        __FNX_DEFAULTS__;
        const KEYBIND_DEFS = [
            ['omnibox', 'Open omnibox & quick bar', 'Focus address bar from anywhere', '打开地址栏与快速搜索框', '在任意页面随时输入网址或搜索'],
            ['new_tab', 'Open new tab', 'Launch a fresh Start Page tab', '新建标签页', '打开一个全新的起始页'],
            ['new_window', 'Open new window', 'Launch an independent browser window (Multi-Window mode)', '新建浏览窗口', '在多窗口模式下新开一个独立窗口'],
            ['new_incognito_window', 'New InPrivate window', 'Open an isolated Private window alongside normal windows', '新建独立无痕窗口', '开启隔离隐私会话的新窗口'],
            ['close_tab', 'Close active tab', 'Close current tab or return home', '关闭当前标签页', '关闭正在浏览的网页'],
            ['reopen_closed_tab', 'Reopen closed tab', 'Restore the most recently closed tab', '恢复刚关闭的标签页', '不小心关错网页时一键找回'],
            ['next_tab', 'Cycle open tabs', 'Switch sequentially to the next tab', '切换到下一个标签页', '顺时针切换已打开的标签页'],
            ['prev_tab', 'Previous open tab', 'Switch sequentially to the previous tab', '切换到上一个标签页', '逆时针切换已打开的标签页'],
            ['reload', 'Reload current page', 'Refresh the active tab', '刷新当前网页', '重新加载正在看的网页'],
            ['go_back', 'Navigate back', 'Step back in tab browsing history', '后退上一页', '返回刚才浏览的页面'],
            ['go_forward', 'Navigate forward', 'Step forward in tab browsing history', '前进下一页', '前往之前回退的页面'],
            ['toggle_side_panel', 'Toggle Side Panel', 'Open or close split web & notes drawer', '开关分屏侧边栏', '呼出或收起右侧小网页与便签'],
            ['pin_tab', 'Pin / unpin active tab', 'Toggle compact pinned state on active tab', '固定 / 取消固定当前标签页', '固定常逛网站并防止误点关闭'],
            ['mute_tab', 'Mute / unmute active tab', 'Silence or restore audio on active tab', '静音 / 取消静音当前标签页', '一键关闭或恢复网页里的声音'],
            ['boss_key', 'Boss Key (Quick Hide & Mute)', 'Mute all tabs and switch to Start Page instantly (press again to restore)', '老板键（一键静音并速隐）', '瞬间静音全部标签并切回干净起始页，再按一次无损恢复'],
            ['bookmark_page', 'Save / remove shortcut', 'Toggle active site in shortcuts.json', '收藏 / 取消收藏当前网站', '快速保存到常用网站栏'],
            ['find_in_page', 'Find in page', 'Open HUD page text search', '页内查找文字', '在当前网页里搜索关键词'],
            ['reader_mode', 'Toggle Reader mode', 'Extract clean distraction-free article', '开关纯净阅读模式', '过滤杂乱广告，专注阅读长文章'],
            ['force_dark', 'Toggle Smart Force Dark', 'Invert bright sites while keeping media', '开关智能夜间深色', '把刺眼的白底网页转成护眼深色'],
            ['fullscreen', 'Immersive fullscreen', 'Toggle borderless window fullscreen', '进入 / 退出全屏浏览', '隐藏系统边框沉浸浏览'],
            ['preferences', 'Toggle Preferences', 'Jump to or leave Preferences', '打开偏好设置', '一键进入浏览器设置界面'],
            ['zoom_in', 'Zoom in', 'Increase page scale by 10%', '放大网页文字与画面', '整体缩放比例 +10%'],
            ['zoom_out', 'Zoom out', 'Decrease page scale by 10%', '缩小网页文字与画面', '整体缩放比例 -10%'],
            ['zoom_reset', 'Reset zoom (100%)', 'Restore default 100% scale', '恢复默认缩放 (100%)', '重置回原始网页大小'],
            ['devtools', 'Open Developer Tools (F12)', 'Open in-window DevDrawer or native DevTools window (configurable in General)', '打开开发者工具 (F12)', '按通用设置中的偏好打开内嵌 DevDrawer 或独立原生调试窗口'],
            ['dev_drawer', 'Toggle Fynexo DevDrawer', 'Open built-in Console, Network, Storage & DOM drawer', '开关内置开发者抽屉', '呼出内置控制台、网络耗时、存储与源码调试面板']
        ];

        const BUILTIN_SHORTCUT_DEFS = [
            ['Ctrl+Shift+W', 'Close current window', 'Close entire browser window (respects close confirmation)', '关闭当前窗口', '关闭整个浏览器窗口（支持关闭防误触确认）'],
            ['Ctrl+F4', 'Close active tab (alias)', 'Windows standard alias for closing current tab', '关闭当前标签页（标准别名）', '与 Ctrl+W 等效的 Windows 标准快捷键'],
            ['Ctrl+PageDown / PageUp', 'Next / previous tab', 'Cycle adjacent tabs in current window', '切换下一个 / 上一个标签页', '与 Ctrl+Tab / Ctrl+Shift+Tab 等效'],
            ['Ctrl+1 ~ 8 / Ctrl+9', 'Jump to tab by position', 'Switch to tabs 1–8, or Ctrl+9 for the last tab', '按序号直达标签页', 'Ctrl+1~8 跳转对应位置，Ctrl+9 跳转最后一个标签'],
            ['Alt+Home', 'Open homepage', 'Navigate current tab back to configured homepage', '返回主页', '在当前标签页直接打开预设主页'],
            ['F6 / Alt+D', 'Focus address bar', 'Standard aliases to jump into Omnibox', '聚焦地址栏（标准别名）', '与 Ctrl+L 等效，快速输入网址或搜索'],
            ['Ctrl+K / Ctrl+Shift+P', 'Command Palette', 'Search browser actions, tabs, and tools', '打开命令面板', '快速模糊搜索浏览器操作、模式与内置工具'],
            ['Ctrl+H', 'Open Browsing History', 'Launch full History manager page', '打开浏览历史记录', '进入完整历史记录管理页'],
            ['Ctrl+J', 'Toggle Downloads', 'Open Downloads popover or manager', '查看下载列表', '快速呼出下载进度与文件列表'],
            ['Ctrl+Shift+O', 'Open Bookmarks Manager', 'Launch full Bookmarks & Reading List page', '打开书签与稍后阅读管理', '直达书签与稍后阅读完整管理页'],
            ['Ctrl+Shift+B', 'Toggle Bookmarks Bar', 'Show or hide the top bookmarks bar', '显示 / 隐藏书签栏', '一键切换顶部常用书签栏显示状态'],
            ['Ctrl+Shift+D', 'Save all tabs as Workspace', 'Snapshot every open tab in this window into a named workspace', '将全部标签保存为工作区', '一键保存当前窗口的所有标签页快照'],
            ['Ctrl+Shift+A', 'Search open tabs', 'Quickly filter and jump across open tabs', '搜索已打开的标签页', '标签很多时快速检索并切换'],
            ['Ctrl+Shift+I', 'Open Developer Tools', 'Standard Chrome/Edge alias for F12 DevTools', '打开开发者工具（标准别名）', '与 F12 同步遵循内嵌 / 独立窗口设置'],
            ['F3 / Ctrl+G (+ Shift)', 'Find next / previous match', 'Step forward or backward through Find-in-Page matches', '页内查找下一个 / 上一个', '配合 Shift 反向跳转上一个匹配项'],
            ['Ctrl+Shift+R / Ctrl+F5', 'Hard reload (bypass cache)', 'Force fresh reload ignoring cached resources', '强制刷新（忽略缓存）', '跳过本地缓存重新拉取当前网页'],
            ['Ctrl+P / Ctrl+S', 'Print / Save page as PDF', 'Open print dialog or export current webpage to PDF', '打印网页 / 导出为 PDF', 'Ctrl+P 打印页面，Ctrl+S 一键导出 PDF'],
            ['Ctrl+U', 'View page source', 'Inspect raw HTML source of current webpage', '查看网页源代码', '在新标签页以 view-source 打开源码'],
            ['Ctrl+Shift+C', 'Copy current URL', 'Copy clean URL of active page when no text is selected', '复制当前网页链接', '未选中文字时一键复制当前页面地址'],
            ['Ctrl+Shift+Delete', 'Clear browsing data', 'Open time-range Clear Data modal', '按时间范围清理浏览数据', '呼出清理历史、Cookie 与缓存弹窗'],
            ['Ctrl + Mouse Wheel', 'Smooth page zoom', 'Scroll up/down while holding Ctrl to adjust zoom (50%–250%)', '滚轮缩放网页', '按住 Ctrl 滚动鼠标滚轮平滑调节缩放比例']
        ];
        const COLOR_TOKEN_DEFS = [
            ['bg', 'Canvas bg', '全局底色'],
            ['panel', 'Topbar / panel', '顶栏与面板背景'],
            ['surface', 'Input surface', '输入框底色'],
            ['elevated', 'Elevated row', '悬停与高亮卡片'],
            ['border', 'Border', '常规边框线'],
            ['border_hover', 'Border hover', '悬停边框线'],
            ['fg', 'Primary text', '主要文字颜色'],
            ['secondary', 'Secondary text', '次要文字颜色'],
            ['muted', 'Muted text', '弱化提示文字'],
            ['accent', 'Accent color', '主题强调色'],
            ['accent_bg', 'Accent tint', '强调浅底色'],
            ['hover', 'Hover state', '按钮悬停色']
        ];

        // =========================================================================
        // Supabase Cloud Extensions (Injected via build.rs / .env.local, never in Git)
        // =========================================================================
        const SUPABASE_CONFIG = __FNX_SUPABASE_JSON__ || {};
        const SUPABASE_STORAGE_KEY = '__fnx_supabase_ext_cfg__';

        const boot = __FNX_BOOT_JSON__ || {};
        let config = Object.assign({
            theme: 'dark',
            enforce_perf: false,
            adblock: true,
            restore_session: true,
            force_dark: false,
            incognito: false,
            window_mode: 'multi',
            language: 'zh',
            default_zoom: 1.0,
            user_agent_mode: 'default',
            custom_user_agent: '',
            tab_cache_mode: 'balanced',
            perf_preset: 'low',
            efficiency_mode: true,
            auto_trim_ram: true,
            tab_sleep_minutes: 15,
            hw_accel: true,
            reduce_animations: false,
            ext_side_panel: false,
            ext_reader_mode: false,
            ext_yt_ad_skipper: false,
            ext_gh_harmonizer: false,
            ext_media_booster: false,
            ext_userscript_engine: true,
            ext_mouse_gestures: true,
            chrome_extensions_enabled: true,
            https_first: true,
            clean_urls: true,
            popup_blocker: true,
            adblock_strict_third_party: true,
            content_filter_mode: 'moderate',
            filter_nsfw_history: true,
            filter_nsfw_session: true,
            private_history_domains: [],
            selection_popup: true,
            selection_translate_lang: 'auto',
            password_autosave: true,
            general_autofill: true,
            parallel_downloads: true,
            download_threads: 8,
            proxy_mode: 'system',
            proxy_server: '',
            page_font_family: '',
            min_font_size: 0,
            site_overrides: {},
            search_engine: 'google',
            homepage: 'fynexo://newtab',
            confirm_window_close: true,
            search_engines: DEFAULT_ENGINES,
            bangs: DEFAULT_BANGS
        }, boot.config || {});
        function isZh() {
            return typeof FynexoI18n !== 'undefined'
                ? FynexoI18n.isZhLocale(config.language)
                : String(config.language || 'zh').toLowerCase().startsWith('zh');
        }
        let styles = boot.styles || {};
        let activeTheme = boot.active_theme || {};
        let themes = Array.isArray(boot.themes) ? boot.themes : [];
        let bookmarks = Array.isArray(boot.bookmarks) ? boot.bookmarks : [];
        let siteRules = Array.isArray(boot.site_rules) ? boot.site_rules : [];
        let adblockCfg = Object.assign({
            custom_blocked_domains: [],
            whitelisted_domains: [],
            popup_allowed_domains: [],
            site_blacklist: [],
            content_filter_allowlist: [],
            cosmetic_rules: [],
            subscriptions: []
        }, boot.adblock || {});
        let shieldPinSet = !!boot.shield_pin_set;
        let shieldPinUnlocked = !!boot.shield_pin_unlocked;
        let shieldPinPanelMode = '';
        let keybinds = Object.assign({}, DEFAULT_KEYBINDS, boot.keybinds || {});

        let themesDir = boot.themes_dir || 'themes/';
        let stylesPath = boot.styles_path || 'config/styles.json';
        let dataDir = boot.data_dir || '';
        function resolveTotalBlockedAds(rustCount) {
            const androidBlocked =
                window.__fynexo_android__ && typeof window.__fynexo_android__.getSessionBlockedAds === 'function'
                    ? (Number(window.__fynexo_android__.getSessionBlockedAds()) || 0)
                    : 0;
            return (Number(rustCount) || 0) + androidBlocked;
        }
        let rustBlockedAds = Number(boot.blocked_ads) || 0;
        let blockedAds = resolveTotalBlockedAds(rustBlockedAds);
        let chromeExtensions = Array.isArray(boot.chrome_extensions) ? boot.chrome_extensions : [];
        let chromeExtEngineActive = !!boot.chrome_ext_engine_active;
        let sitePermissions = (boot.site_permissions && typeof boot.site_permissions === 'object') ? boot.site_permissions : {};
        let browserProfiles = Array.isArray(boot.profiles) ? boot.profiles : [];
        let activeProfileId = String(boot.active_profile_id || 'default');
        let appVersion = String(boot.app_version || '0.1.0');
        let historyEntries = Array.isArray(boot.history) ? boot.history : [];
        let sharedTabs = Array.isArray(boot.shared_tabs) ? boot.shared_tabs : [];
        let vaultCount = Number(boot.vault_count) || 0;
        let vaultEntries = [];
        let vaultNeverHosts = [];
        let vaultLoadedOnce = false;
        let detectedBrowsers = [];
        let browsersAutoScanned = false;
        let historyCount = historyEntries.length;
        let activeScFolder = '';

        let editingRuleId = null;
        let recordingActionKey = null;

        function getEngines() {
            return (Array.isArray(config.search_engines) && config.search_engines.length > 0)
                ? config.search_engines
                : DEFAULT_ENGINES;
        }
        function getBangs() {
            return Array.isArray(config.bangs) ? config.bangs : DEFAULT_BANGS;
        }

        function sendIpc(data) {
            const raw = JSON.stringify(data);
            if (window.ipc && typeof window.ipc.postMessage === 'function') {
                window.ipc.postMessage(raw);
            } else if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.ipc) {
                window.__TAURI_INTERNALS__.ipc.postMessage(raw);
            }
        }

        let toastTimer = null;
        function showToast(text) {
            const t = document.getElementById('toast');
            const m = document.getElementById('toastMsg');
            m.textContent = text;
            t.style.display = 'inline-flex';
            if (toastTimer) clearTimeout(toastTimer);
            toastTimer = setTimeout(() => { t.style.display = 'none'; }, 1800);
        }

        function setSwitchState(btnId, on, labelId, onText, offText) {
            const btn = document.getElementById(btnId);
            if (btn) {
                btn.classList.toggle('on', !!on);
                btn.setAttribute('aria-checked', on ? 'true' : 'false');
            }
            if (labelId) {
                const lbl = document.getElementById(labelId);
                if (lbl) lbl.textContent = on ? onText : offText;
            }
        }

        function createSvgEl(tag, attrs) {
            const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
            for (const k in attrs) el.setAttribute(k, String(attrs[k]));
            return el;
        }

        let faviconPageLoaded = document.readyState === 'complete';
        const faviconQueue = [];
        let googleFaviconFails = 0;
        let googleFaviconBlocked = false;
        if (!faviconPageLoaded) {
            window.addEventListener('load', () => {
                faviconPageLoaded = true;
                while (faviconQueue.length > 0) {
                    const fn = faviconQueue.shift();
                    setTimeout(fn, 0);
                }
            }, { once: true });
        }

        function scheduleFaviconLoad(fn) {
            if (faviconPageLoaded) {
                setTimeout(fn, 0);
            } else {
                faviconQueue.push(fn);
            }
        }

        function createSiteEmblem(url) {
            const wrap = document.createElement('span');
            wrap.className = 'rc-emblem';
            const fallback = document.createElement('span');
            fallback.className = 'rc-emblem-fallback';
            const gSvg = createSvgEl('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' });
            gSvg.appendChild(createSvgEl('circle', { cx: 8, cy: 8, r: 5.8, stroke: 'currentColor', 'stroke-width': 1.3 }));
            gSvg.appendChild(createSvgEl('path', { d: 'M2.6 8h10.8M8 2.2c1.8 1.6 2.6 3.7 2.6 5.8s-.8 4.2-2.6 5.8M8 2.2C6.2 3.8 5.4 5.9 5.4 8s.8 4.2 2.6 5.8', stroke: 'currentColor', 'stroke-width': 1.1 }));
            fallback.appendChild(gSvg);
            wrap.appendChild(fallback);

            try {
                const raw = String(url || '').replace('{query}', 'test');
                const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : ('https://' + raw));
                if (/^https?:$/.test(parsed.protocol) && parsed.hostname) {
                    const googleSrc = 'https://www.google.com/s2/favicons?sz=32&domain=' + encodeURIComponent(parsed.hostname);
                    const directSrc = parsed.origin + '/favicon.ico';

                    const tryLoadFavicon = (src, timeoutMs, onFail) => {
                        if (!wrap.isConnected) return;
                        const img = document.createElement('img');
                        img.className = 'rc-emblem-img';
                        img.alt = '';
                        img.loading = 'lazy';
                        img.decoding = 'async';
                        img.referrerPolicy = 'no-referrer';
                        img.style.display = 'none';
                        let settled = false;
                        const timer = setTimeout(() => {
                            if (settled) return;
                            settled = true;
                            img.onload = null;
                            img.onerror = null;
                            img.src = '';
                            img.remove();
                            if (typeof onFail === 'function') onFail();
                        }, timeoutMs);
                        img.onload = () => {
                            if (settled) return;
                            settled = true;
                            clearTimeout(timer);
                            if (img.naturalWidth > 0) {
                                fallback.style.display = 'none';
                                img.style.display = 'block';
                            } else {
                                img.remove();
                                if (typeof onFail === 'function') onFail();
                            }
                        };
                        img.onerror = () => {
                            if (settled) return;
                            settled = true;
                            clearTimeout(timer);
                            img.remove();
                            if (typeof onFail === 'function') onFail();
                        };
                        img.src = src;
                        wrap.appendChild(img);
                    };

                    scheduleFaviconLoad(() => {
                        if (!wrap.isConnected) return;
                        const startDirect = () => tryLoadFavicon(directSrc, 2500, null);
                        if (googleFaviconBlocked) {
                            startDirect();
                        } else {
                            tryLoadFavicon(googleSrc, 3000, () => {
                                googleFaviconFails += 1;
                                if (googleFaviconFails >= 2) googleFaviconBlocked = true;
                                startDirect();
                            });
                        }
                    });
                }
            } catch (_) {}
            return wrap;
        }

        function toSixDigitHex(raw) {
            const s = String(raw || '').trim();
            if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
            if (/^#[0-9a-fA-F]{3}$/.test(s)) {
                return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
            }
            return '#0B0B0E';
        }

        function isLightHex(hex) {
            const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
            if (!m) return false;
            const n = parseInt(m[1], 16);
            return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) > 140;
        }

        function resolveThemePalette() {
            const useCustom = !!(styles.colors && styles.colors.use_custom_colors);
            const matched = themes.find(item => item && item.id === config.theme);
            const src = useCustom ? (styles.colors || {}) : ((matched && matched.colors) ? matched.colors : (activeTheme || {}));
            const d = (typeof DEFAULT_STYLES !== 'undefined' && DEFAULT_STYLES.colors) || {};

            return {
                bg: src.bg || d.bg,
                panel: src.panel || d.panel,
                surface: src.surface || d.surface || src.panel || d.panel,
                elevated: src.elevated || d.elevated,
                border: src.border || d.border,
                borderHover: src.border_hover || src.borderHover || d.border_hover,
                fg: src.fg || d.fg,
                secondary: src.secondary || d.secondary,
                muted: src.muted || d.muted,
                accent: src.accent || d.accent,
                accentBg: src.accent_bg || src.accentBg || d.accent_bg,
                hover: src.hover || d.hover,
                tabActive: src.tab_active || src.tabActive || d.tab_active || src.elevated || d.elevated
            };
        }

        function renderColorTokensStudio() {
            const studio = document.getElementById('paletteStudio');
            const grid = document.getElementById('colorTokensGrid');
            const useCustom = !!(styles.colors && styles.colors.use_custom_colors);
            studio.classList.toggle('open', useCustom);
            if (!useCustom) return;

            grid.textContent = '';
            styles.colors = styles.colors || {};
            const frag = document.createDocumentFragment();
            const defaultColors = (typeof DEFAULT_STYLES !== 'undefined' && DEFAULT_STYLES.colors) || {};

            COLOR_TOKEN_DEFS.forEach(([key, enLabel, zhLabel]) => {
                const label = isZh() ? (zhLabel || enLabel) : enLabel;
                const curVal = styles.colors[key] || defaultColors[key] || '#000000';
                const box = document.createElement('div');
                box.className = 'color-swatch-box';

                const picker = document.createElement('input');
                picker.type = 'color';
                picker.className = 'color-picker-native';
                picker.value = toSixDigitHex(curVal);

                const meta = document.createElement('div');
                meta.className = 'color-token-meta';
                const lbl = document.createElement('span');
                lbl.className = 'color-token-lbl';
                lbl.textContent = label;
                const hexInp = document.createElement('input');
                hexInp.type = 'text';
                hexInp.className = 'color-token-hex';
                hexInp.value = curVal;

                picker.oninput = () => {
                    styles.colors[key] = picker.value;
                    hexInp.value = picker.value;
                    applySettingsSurface();
                };
                picker.onchange = () => { pushStyles(`Updated ${key}`); };
                hexInp.onchange = () => {
                    const v = hexInp.value.trim();
                    if (v) {
                        styles.colors[key] = v;
                        picker.value = toSixDigitHex(v);
                        pushStyles(`Updated ${key}`);
                    }
                };

                meta.appendChild(lbl);
                meta.appendChild(hexInp);
                box.appendChild(picker);
                box.appendChild(meta);
                frag.appendChild(box);
            });

            grid.appendChild(frag);
        }

        function applySettingsSurface() {
            const useCustom = !!(styles.colors && styles.colors.use_custom_colors);
            const t = resolveThemePalette();
            const root = document.documentElement;
            const light = isLightHex(t.bg);

            root.classList.toggle('zero-fx', !!config.enforce_perf);
            root.classList.toggle('reduce-motion', !!config.reduce_animations);
            if (light) root.setAttribute('data-theme-kind', 'light');
            else root.removeAttribute('data-theme-kind');

            root.style.setProperty('--fnx-bg', t.bg);
            root.style.setProperty('--fnx-panel', t.panel);
            root.style.setProperty('--fnx-surface', t.surface);
            root.style.setProperty('--fnx-elevated', t.elevated);
            root.style.setProperty('--fnx-hover', t.hover);
            root.style.setProperty('--fnx-tab-active', t.tabActive || t.elevated);
            root.style.setProperty('--fnx-fg', t.fg);
            root.style.setProperty('--fnx-secondary', t.secondary);
            root.style.setProperty('--fnx-muted', t.muted);
            root.style.setProperty('--fnx-accent', t.accent);
            const onAccent = (() => {
                const m = String(t.accent || '').trim().match(/^#([0-9a-f]{6})$/i);
                if (!m) return '#ffffff';
                const n = parseInt(m[1], 16);
                const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
                const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
                return lum > 0.185 ? '#0b0e17' : '#ffffff';
            })();
            root.style.setProperty('--fnx-on-accent', onAccent);

            root.style.setProperty('--fnx-divider', `color-mix(in srgb, ${t.fg} ${light ? '8%' : '6%'}, transparent)`);
            root.style.setProperty('--fnx-hairline', `color-mix(in srgb, ${t.fg} ${light ? '12%' : '9%'}, transparent)`);
            root.style.setProperty('--fnx-hairline-hover', `color-mix(in srgb, ${t.fg} ${light ? '20%' : '16%'}, transparent)`);
            root.style.setProperty('--fnx-btn-bg', `color-mix(in srgb, ${t.fg} 5%, transparent)`);
            root.style.setProperty('--fnx-btn-bg-hover', `color-mix(in srgb, ${t.fg} 10%, transparent)`);
            root.style.setProperty('--fnx-faint', `color-mix(in srgb, ${t.muted} 82%, ${t.bg})`);

            const sp = styles.settings_page || {};
            const sw = sp.sidebar_width && sp.sidebar_width !== '244px' ? sp.sidebar_width : '224px';
            root.style.setProperty('--cfg-sidebar-w', sw);
            if (sp.content_padding && sp.content_padding !== '28px 36px') {
                root.style.setProperty('--cfg-content-pad', sp.content_padding);
            } else {
                root.style.setProperty('--cfg-content-pad', '0 36px 56px');
            }

            const appEl = document.getElementById('__fynexo_settings_app__');
            appEl.classList.toggle('compact-width', sp.full_width === false);

            const customCssEl = document.getElementById('__fynexo_settings_custom_css__');
            if (customCssEl) customCssEl.textContent = sp.custom_css || '';
            if (typeof applyGlobalDesignTokens === 'function') applyGlobalDesignTokens(styles);

            setSwitchState('btnCustomColorsToggle', useCustom);

            document.querySelectorAll('.theme-card').forEach(card => {
                card.classList.toggle('active', !useCustom && card.dataset.theme === config.theme);
            });
            if (typeof updateStudioLivePreview === 'function') updateStudioLivePreview();
        }

        function updateStudioLivePreview() {
            const chromeEl = document.getElementById('mlpChrome');
            const stageEl = document.getElementById('mlpBodyStage');
            const capEl = document.getElementById('mlpStageCaption');
            const badgeEl = document.getElementById('mlpStageBadge');
            if (!chromeEl || !stageEl) return;
            const tb = styles.topbar || {};
            const ts = styles.tabs || {};
            const ab = styles.address_bar || {};
            const layout = (tb.layout || 'deck').toLowerCase();
            const pos = (ab.position || 'center').toLowerCase();
            const isGlass = String(tb.background || '').includes('transparent') || String(tb.custom_css || '').includes('backdrop-filter');

            chromeEl.classList.toggle('is-compact', layout === 'compact');
            chromeEl.classList.toggle('is-vertical', layout === 'vertical');
            chromeEl.classList.toggle('is-glass', isGlass);
            chromeEl.classList.toggle('addr-left', pos === 'left');
            chromeEl.classList.toggle('addr-right', pos === 'right');
            stageEl.classList.toggle('is-vertical', layout === 'vertical');

            const box = document.getElementById('studioLivePreview');
            if (box) {
                box.style.setProperty('--mlp-tab-r', ts.border_radius || '8px');
                box.style.setProperty('--mlp-tab-h', ts.height || '26px');
                box.style.setProperty('--mlp-tab-gap', ts.gap || '4px');
                box.style.setProperty('--mlp-addr-r', ab.border_radius || '8px');
            }
            const zh = isZh();
            if (capEl) capEl.textContent = zh ? '组件外观实时预览' : 'Live Chrome Preview';
            if (badgeEl) {
                badgeEl.textContent = layout === 'vertical'
                    ? (zh ? '左侧竖排边栏' : 'Sidebar')
                    : layout === 'compact'
                        ? (zh ? '极简单栏' : 'Compact')
                        : (zh ? '经典双栏' : 'Deck');
            }
        }

        function renderThemeGrid() {
            const themeGrid = document.getElementById('themeGrid');
            themeGrid.textContent = '';
            const useCustom = !!(styles.colors && styles.colors.use_custom_colors);
            const frag = document.createDocumentFragment();

            themes.forEach(item => {
                if (!item || !item.id) return;
                const c = item.colors || item;
                const borderHover = c.border_hover || c.borderHover || '#34343e';
                const accentBg = c.accent_bg || c.accentBg || '#1b1d36';

                const card = document.createElement('div');
                card.className = (!useCustom && item.id === config.theme) ? 'theme-card active' : 'theme-card';
                card.dataset.theme = item.id;
                card.setAttribute('role', 'button');
                card.tabIndex = 0;

                const preview = document.createElement('div');
                preview.className = 'mini-preview';
                preview.style.background = c.bg;

                const bar = document.createElement('div');
                bar.className = 'mini-bar';
                bar.style.background = c.panel;

                const tabsWrap = document.createElement('div');
                tabsWrap.className = 'mini-tabs';

                const tab1 = document.createElement('div');
                tab1.className = 'mini-tab';
                tab1.style.background = c.elevated;
                tab1.style.border = `1px solid ${c.border}`;
                const dot1 = document.createElement('span');
                dot1.className = 'mini-dot';
                dot1.style.background = c.accent;
                const line1 = document.createElement('span');
                line1.className = 'mini-line';
                line1.style.background = c.fg;
                tab1.appendChild(dot1);
                tab1.appendChild(line1);

                const tab2 = document.createElement('div');
                tab2.className = 'mini-tab';
                const line2 = document.createElement('span');
                line2.className = 'mini-line';
                line2.style.width = '14px';
                line2.style.background = c.muted;
                tab2.appendChild(line2);

                tabsWrap.appendChild(tab1);
                tabsWrap.appendChild(tab2);

                const omni = document.createElement('div');
                omni.className = 'mini-omnibox';
                omni.style.background = c.surface || c.panel;
                omni.style.border = `1px solid ${c.border}`;

                bar.appendChild(tabsWrap);
                bar.appendChild(omni);

                const body = document.createElement('div');
                body.className = 'mini-body';
                const col = document.createElement('div');
                col.className = 'mini-canvas-col';
                const b1 = document.createElement('div');
                b1.style.cssText = `width: 52%; height: 4px; border-radius: 2px; background: ${borderHover};`;
                const b2 = document.createElement('div');
                b2.style.cssText = `width: 34%; height: 3px; border-radius: 2px; background: ${c.border};`;
                col.appendChild(b1);
                col.appendChild(b2);

                const pill = document.createElement('div');
                pill.style.cssText = `width: 22px; height: 11px; border-radius: 3px; background: ${accentBg}; border: 1px solid ${c.accent};`;

                body.appendChild(col);
                body.appendChild(pill);

                preview.appendChild(bar);
                preview.appendChild(body);

                const info = document.createElement('div');
                info.className = 'theme-info';

                const nameWrap = document.createElement('span');
                nameWrap.className = 'theme-name-wrap';
                const nm = document.createElement('span');
                nm.className = 'theme-name';
                nm.textContent = item.name || item.id;
                const activeTag = document.createElement('span');
                activeTag.className = 'theme-active-tag';
                activeTag.textContent = isZh() ? '使用中' : 'Active';
                nameWrap.appendChild(nm);
                if (item.styles) {
                    const packTag = document.createElement('span');
                    packTag.className = 'ext-mem-tag';
                    packTag.style.marginLeft = '4px';
                    packTag.textContent = isZh() ? '整包' : 'Pack';
                    nameWrap.appendChild(packTag);
                }
                nameWrap.appendChild(activeTag);

                const rightWrap = document.createElement('span');
                rightWrap.className = 'theme-meta-right';
                const hx = document.createElement('span');
                hx.className = 'theme-hex';
                hx.textContent = `${item.id}.json`;
                rightWrap.appendChild(hx);

                if (!item.builtin) {
                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'theme-del-btn';
                    delBtn.title = isZh() ? `删除自定义主题 ${item.id}.json` : `Delete custom theme ${item.id}.json`;
                    delBtn.textContent = '×';
                    delBtn.onclick = (e) => {
                        e.stopPropagation();
                        sendIpc({ type: 'DELETE_THEME', id: item.id });
                    };
                    rightWrap.appendChild(delBtn);
                }

                info.appendChild(nameWrap);
                info.appendChild(rightWrap);

                const sub = document.createElement('div');
                sub.className = 'theme-sub';
                sub.textContent = item.description || (isZh() ? '自定义 JSON 主题' : 'Custom JSON palette');

                card.appendChild(preview);
                card.appendChild(info);
                card.appendChild(sub);

                const selectThisTheme = () => {
                    config.theme = item.id;
                    config.theme_schedule_mode = 'manual';
                    activeTheme = c;
                    if (styles.colors && styles.colors.use_custom_colors) {
                        styles.colors.use_custom_colors = false;
                        sendIpc({ type: 'SAVE_STYLES', styles: styles });
                        document.getElementById('jsonEditor').value = JSON.stringify(styles, null, 2);
                    }
                    renderColorTokensStudio();
                    applySettingsSurface();
                    saveConfig(isZh() ? `已切换主题：${item.name || item.id}` : `Theme set to ${item.name || item.id}`);
                };

                card.onclick = selectThisTheme;
                card.onkeydown = (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectThisTheme();
                    }
                };

                frag.appendChild(card);
            });

            themeGrid.appendChild(frag);
        }

        function createCompactDeleteBtn(title, onDelete) {
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'rc-del';
            del.textContent = '×';
            del.title = title;
            del.setAttribute('aria-label', title);
            del.onclick = (e) => {
                e.stopPropagation();
                onDelete();
            };
            return del;
        }

        function renderEngineTable() {
            const tbl = document.getElementById('engineTable');
            tbl.textContent = '';
            const list = getEngines();
            const builtinIds = ['google', 'duckduckgo', 'bing', 'baidu'];
            const frag = document.createDocumentFragment();

            list.forEach(eng => {
                const isDef = eng.id === config.search_engine;
                const row = document.createElement('div');
                row.className = 'rc-row clickable' + (isDef ? ' is-default' : '');

                const left = document.createElement('div');
                left.className = 'rc-left';
                const radio = document.createElement('span');
                radio.className = 'rc-radio';
                left.appendChild(radio);
                left.appendChild(createSiteEmblem(eng.url));

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = eng.name || eng.id;
                const tpl = document.createElement('span');
                tpl.className = 'rc-tpl';
                tpl.textContent = eng.url || '';
                mid.appendChild(nm);
                mid.appendChild(tpl);

                const right = document.createElement('div');
                right.className = 'rc-right';
                if (isDef) {
                    const pill = document.createElement('span');
                    pill.className = 'rc-active-pill';
                    pill.textContent = isZh() ? '默认' : 'Default';
                    right.appendChild(pill);
                }
                if (!builtinIds.includes(eng.id) && list.length > 1) {
                    right.appendChild(createCompactDeleteBtn(isZh() ? '删除自定义搜索引擎' : 'Remove custom search engine', () => {
                        config.search_engines = list.filter(x => x.id !== eng.id);
                        if (config.search_engine === eng.id) {
                            config.search_engine = config.search_engines[0].id;
                        }
                        renderEngineTable();
                        saveConfig(isZh() ? '已删除搜索引擎' : 'Removed search engine');
                    }));
                }

                row.onclick = () => {
                    config.search_engine = eng.id;
                    renderEngineTable();
                    saveConfig((isZh() ? '默认搜索引擎：' : 'Search engine: ') + (eng.name || eng.id));
                };

                row.appendChild(left);
                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });
            tbl.appendChild(frag);
        }

        function renderBangsTable() {
            const tbl = document.getElementById('bangsTable');
            tbl.textContent = '';
            const bangs = getBangs();
            if (bangs.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.textContent = isZh() ? '暂无 !bang 快捷搜索指令 — 可在下方添加。' : 'No !bang triggers yet — add one below.';
                tbl.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            bangs.forEach((b, idx) => {
                if (!b || !b.trigger) return;
                const trigStr = b.trigger.startsWith('!') ? b.trigger : ('!' + b.trigger);
                const row = document.createElement('div');
                row.className = 'rc-row';

                const left = document.createElement('div');
                left.className = 'rc-left';
                const badge = document.createElement('span');
                badge.className = 'rc-badge';
                badge.textContent = trigStr;
                left.appendChild(badge);

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = b.name || trigStr.slice(1);
                const tpl = document.createElement('span');
                tpl.className = 'rc-tpl';
                tpl.textContent = b.url || '';
                mid.appendChild(nm);
                mid.appendChild(tpl);

                const right = document.createElement('div');
                right.className = 'rc-right';
                right.appendChild(createCompactDeleteBtn(isZh() ? `删除 ${trigStr}` : `Remove ${trigStr}`, () => {
                    config.bangs = bangs.filter((_, i) => i !== idx);
                    renderBangsTable();
                    saveConfig(isZh() ? `已删除指令 ${trigStr}` : `Removed ${trigStr}`);
                }));

                row.appendChild(left);
                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });
            tbl.appendChild(frag);
        }

        function renderShortcutsTable() {
            const zh = isZh();
            const tbl = document.getElementById('shortcutsTable');
            const folderBar = document.getElementById('shortcutsFolderBar');
            const inpFolder = document.getElementById('inputScFolder');
            if (inpFolder) inpFolder.placeholder = zh ? '文件夹（可选）' : 'Folder (optional)';
            tbl.textContent = '';

            const folders = [];
            bookmarks.forEach(bm => {
                const f = String((bm && bm.folder) || '').trim();
                if (f && folders.indexOf(f) === -1) folders.push(f);
            });
            if (activeScFolder && folders.indexOf(activeScFolder) === -1) activeScFolder = '';

            if (folderBar) {
                if (folders.length > 0) {
                    folderBar.style.display = 'flex';
                    folderBar.textContent = '';
                    const addChip = (label, val) => {
                        const b = document.createElement('button');
                        b.type = 'button';
                        b.className = 'preset-chip';
                        b.textContent = label;
                        if (activeScFolder === val) {
                            b.style.borderColor = 'var(--fnx-accent)';
                            b.style.color = 'var(--fnx-fg)';
                        }
                        b.onclick = () => {
                            activeScFolder = val;
                            renderShortcutsTable();
                        };
                        folderBar.appendChild(b);
                    };
                    addChip(zh ? '全部' : 'All', '');
                    folders.forEach(f => addChip(f, f));
                } else {
                    folderBar.style.display = 'none';
                }
            }

            const visible = activeScFolder
                ? bookmarks.filter(bm => String((bm && bm.folder) || '').trim() === activeScFolder)
                : bookmarks;

            if (visible.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.textContent = zh ? '暂无常用网站 — 可在下方添加。' : 'No shortcuts saved — add one below.';
                tbl.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            visible.forEach(bm => {
                const row = document.createElement('div');
                row.className = 'rc-row';

                const left = document.createElement('div');
                left.className = 'rc-left';
                left.appendChild(createSiteEmblem(bm.url));

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = bm.title || bm.url;
                const tpl = document.createElement('span');
                tpl.className = 'rc-tpl';
                tpl.textContent = bm.url || '';
                mid.appendChild(nm);
                if (bm.folder) {
                    const fTag = document.createElement('span');
                    fTag.className = 'ext-mem-tag';
                    fTag.style.marginLeft = '6px';
                    fTag.textContent = bm.folder;
                    mid.appendChild(fTag);
                }
                mid.appendChild(tpl);

                const right = document.createElement('div');
                right.className = 'rc-right';
                right.appendChild(createCompactDeleteBtn(zh ? '移除常用网站' : 'Remove shortcut', () => {
                    sendIpc({ type: 'REMOVE_BOOKMARK', url: bm.url });
                }));

                row.appendChild(left);
                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });
            tbl.appendChild(frag);
        }

        function renderDomainTable(targetId, domains, emptyText, onRemove) {
            const tbl = document.getElementById(targetId);
            tbl.textContent = '';
            if (domains.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.textContent = emptyText;
                tbl.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            domains.forEach(dom => {
                const row = document.createElement('div');
                row.className = 'rc-row';

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const txt = document.createElement('span');
                txt.className = 'rc-tpl';
                txt.style.color = 'var(--fnx-fg)';
                txt.textContent = dom;
                mid.appendChild(txt);

                const right = document.createElement('div');
                right.className = 'rc-right';
                right.appendChild(createCompactDeleteBtn(`Remove ${dom}`, () => onRemove(dom)));

                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });
            tbl.appendChild(frag);
        }

        function cleanDomainInput(raw) {
            return String(raw || '')
                .trim()
                .toLowerCase()
                .replace(/^https?:\/\//, '')
                .split(/[/?#]/)[0]
                .split(':')[0]
                .replace(/^\*\./, '')
                .replace(/^www\./, '')
                .replace(/^\.+|\.+$/g, '');
        }

        function renderAdblockDomainLists() {
            const zh = isZh();
            const bList = Array.isArray(adblockCfg.custom_blocked_domains) ? adblockCfg.custom_blocked_domains : [];
            const wList = Array.isArray(adblockCfg.whitelisted_domains) ? adblockCfg.whitelisted_domains : [];
            const blList = Array.isArray(adblockCfg.site_blacklist) ? adblockCfg.site_blacklist : [];
            const caList = Array.isArray(adblockCfg.content_filter_allowlist) ? adblockCfg.content_filter_allowlist : [];
            const paList = Array.isArray(adblockCfg.popup_allowed_domains) ? adblockCfg.popup_allowed_domains : [];

            const setTextById = (id, zhTxt, enTxt) => {
                const el = document.getElementById(id);
                if (el) el.textContent = zh ? zhTxt : enTxt;
            };
            setTextById('hdrAdblockWhitelist', '广告白名单（仅白名单不拦截广告）', 'Adblock Allowlist (skip adblock)');
            setTextById('hdrSiteBlacklist', '站点黑名单（彻底禁止访问）', 'Site Blacklist (completely blocked)');
            setTextById('hdrContentAllowlist', '18+ 内容过滤白名单（显示少数模式）', '18+ Filter Allowlist (Moderate mode)');
            setTextById('hdrPopupAllowlist', '弹窗信任白名单（允许弹窗）', 'Popup Trusted Sites');
            setTextById('hdrCustomBlocked', '额外屏蔽的子资源/广告域名', 'Extra blocked subresource domains');
            setTextById('btnAddWhiteDomain', '+ 放行', '+ Allow');
            setTextById('btnAddSiteBlacklist', '+ 拉黑', '+ Blacklist');
            setTextById('btnAddContentAllow', '+ 放行', '+ Allow');
            setTextById('btnAddPopupAllow', '+ 信任', '+ Trust');
            setTextById('btnAddBlockDomain', '+ 屏蔽', '+ Block');

            renderDomainTable('whitelistDomainsList', wList, zh ? '暂无白名单（所有网站默认拦截广告）。' : 'Empty — all sites are protected by default.', (dom) => {
                adblockCfg.whitelisted_domains = wList.filter(x => x !== dom);
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? `已移出广告白名单：${dom}` : `Removed ${dom} from allowlist`);
            });

            renderDomainTable('siteBlacklistList', blList, zh ? '暂无黑名单网址。' : 'No blacklisted sites.', (dom) => {
                if (shieldPinSet && !shieldPinUnlocked) {
                    showToast(zh ? 'Shield 保护锁已锁定，请先在上方输入 PIN 解锁' : 'Shield PIN is locked — unlock above first');
                    return;
                }
                adblockCfg.site_blacklist = blList.filter(x => x !== dom);
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? `已从黑名单移除：${dom}` : `Removed ${dom} from blacklist`);
            });

            renderDomainTable('contentAllowlistList', caList, zh ? '暂无自定义放行域名（已内置主流安全 18+ 站点）。' : 'No extra domains (verified platforms built-in).', (dom) => {
                if (shieldPinSet && !shieldPinUnlocked) {
                    showToast(zh ? 'Shield 保护锁已锁定，请先在上方输入 PIN 解锁' : 'Shield PIN is locked — unlock above first');
                    return;
                }
                adblockCfg.content_filter_allowlist = caList.filter(x => x !== dom);
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? `已移出内容过滤白名单：${dom}` : `Removed ${dom} from content allowlist`);
            });

            renderDomainTable('popupAllowedList', paList, zh ? '暂无弹窗信任站点（默认拦截所有可疑弹窗）。' : 'No trusted popup sites (suspicious popups blocked).', (dom) => {
                adblockCfg.popup_allowed_domains = paList.filter(x => x !== dom);
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? `已取消弹窗信任：${dom}` : `Removed popup trust for ${dom}`);
            });

            renderDomainTable('blockedDomainsList', bList, zh ? '暂无额外屏蔽域名。' : 'No extra blocked domains.', (dom) => {
                adblockCfg.custom_blocked_domains = bList.filter(x => x !== dom);
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? `已移出屏蔽列表：${dom}` : `Unblocked ${dom}`);
            });

            renderAdblockSubscriptionsAndCosmetics();
        }

        function renderAdblockSubscriptionsAndCosmetics() {
            const zh = isZh();
            setPlainRowI18n(
                document.getElementById('lblAdblockSubs'),
                '社区规则订阅（广告 / 赌博 / 未验证 18+ 实时拦截库）',
                'Community filter subscriptions (Ads / Gambling / 18+ Blocklists)'
            );
            setPlainRowI18n(
                document.getElementById('hintAdblockSubs'),
                '订阅开源广告、赌博与未验证 18+ 域名库（后台每 24 小时静默更新，本地缓存零启动延迟；赌博/18+ 订阅库自动联动上方内容过滤模式）。',
                'Subscribe to open-source ad, gambling & 18+ domain lists (auto-refreshed every 24h in background; gambling/18+ lists power Content Filter).'
            );
            const btnUpd = document.getElementById('btnUpdateAdblockSubs');
            if (btnUpd) btnUpd.textContent = zh ? '立即更新全部' : 'Update all lists';
            const btnAddSub = document.getElementById('btnAddCustomSub');
            if (btnAddSub) btnAddSub.textContent = zh ? '+ 添加订阅' : '+ Subscribe';
            const inpSubName = document.getElementById('inputCustomSubName');
            if (inpSubName) inpSubName.placeholder = zh ? '列表名称' : 'List name';
            const selSubKind = document.getElementById('selCustomSubKind');
            if (selSubKind && selSubKind.options.length >= 3) {
                selSubKind.options[0].textContent = zh ? '广告规则' : 'Adblock';
                selSubKind.options[1].textContent = zh ? '赌博拦截库' : 'Gambling';
                selSubKind.options[2].textContent = zh ? '18+ 拦截库' : '18+ Adult';
            }

            const subBox = document.getElementById('adblockSubsList');
            if (subBox) {
                subBox.textContent = '';
                const subs = Array.isArray(adblockCfg.subscriptions) ? adblockCfg.subscriptions : [];
                if (!subs.length) {
                    const empty = document.createElement('div');
                    empty.className = 'rc-empty';
                    empty.textContent = zh ? '暂无规则订阅。' : 'No filter subscriptions.';
                    subBox.appendChild(empty);
                } else {
                    const frag = document.createDocumentFragment();
                    subs.forEach((sub) => {
                        const row = document.createElement('div');
                        row.className = 'rc-row';
                        row.style.gap = '10px';
                        const info = document.createElement('div');
                        info.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;';
                        const titleRow = document.createElement('div');
                        titleRow.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;';
                        const kindKey = String(sub.kind || 'adblock').toLowerCase();
                        const kindBadge = document.createElement('span');
                        kindBadge.className = 'domain-col-tag';
                        kindBadge.style.cssText = 'flex-shrink:0;font-size:10px;padding:1px 6px;';
                        if (kindKey === 'gambling') {
                            kindBadge.textContent = zh ? '赌博过滤' : 'Gambling';
                            kindBadge.style.color = '#f87171';
                            kindBadge.style.borderColor = 'rgba(248,113,113,0.38)';
                        } else if (kindKey === 'adult') {
                            kindBadge.textContent = zh ? '18+ 过滤' : '18+ Filter';
                            kindBadge.style.color = '#fbbf24';
                            kindBadge.style.borderColor = 'rgba(251,191,36,0.38)';
                        } else {
                            kindBadge.textContent = zh ? '广告' : 'Ads';
                        }
                        const titleEl = document.createElement('div');
                        titleEl.style.cssText = 'font-size:12.5px;font-weight:500;color:var(--fnx-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        titleEl.textContent = sub.name || sub.id;
                        titleRow.append(kindBadge, titleEl);
                        const metaEl = document.createElement('div');
                        metaEl.className = 'mono';
                        metaEl.style.cssText = 'font-size:11px;color:var(--fnx-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        const rulesTotal = (Number(sub.rule_count) || 0) + (Number(sub.cosmetic_count) || 0);
                        const updText = sub.last_updated
                            ? (zh ? '更新于 ' : 'Updated ') + new Date(sub.last_updated * 1000).toLocaleDateString()
                            : (zh ? '尚未下载' : 'Not downloaded yet');
                        metaEl.textContent = sub.last_error
                            ? ((zh ? '更新失败：' : 'Error: ') + sub.last_error)
                            : `${rulesTotal.toLocaleString()} ${zh ? '条规则' : 'rules'} · ${updText}`;
                        info.append(titleRow, metaEl);

                        const ctrls = document.createElement('div');
                        ctrls.style.cssText = 'display:inline-flex;align-items:center;gap:8px;flex-shrink:0;';
                        const sw = document.createElement('button');
                        sw.type = 'button';
                        sw.className = 'fnx-switch' + (sub.enabled ? ' on' : '');
                        sw.setAttribute('role', 'switch');
                        sw.setAttribute('aria-checked', sub.enabled ? 'true' : 'false');
                        sw.onclick = () => {
                            sendIpc({ type: 'ADBLOCK_TOGGLE_SUBSCRIPTION', id: sub.id, enabled: !sub.enabled });
                        };
                        ctrls.appendChild(sw);
                        if (!sub.builtin) {
                            const rmBtn = document.createElement('button');
                            rmBtn.type = 'button';
                            rmBtn.className = 'rc-del';
                            rmBtn.textContent = '×';
                            rmBtn.title = zh ? '删除自定义订阅' : 'Remove custom subscription';
                            rmBtn.onclick = () => sendIpc({ type: 'ADBLOCK_REMOVE_SUBSCRIPTION', id: sub.id });
                            ctrls.appendChild(rmBtn);
                        }
                        row.append(info, ctrls);
                        frag.appendChild(row);
                    });
                    subBox.appendChild(frag);
                }
            }

            setPlainRowI18n(
                document.getElementById('lblCosmeticRules'),
                '页面元素屏蔽规则 (点选屏蔽 / Cosmetic CSS)',
                'Blocked page elements (Element Picker & Cosmetic CSS)'
            );
            setPlainRowI18n(
                document.getElementById('hintCosmeticRules'),
                '在任意网页右键 →「屏蔽页面元素」即可可视化点选永久隐藏广告浮窗，或手动添加规则（例：example.com##.ad-box）。',
                'Right-click any webpage -> Block page element, or add ABP rules manually (e.g. example.com##.ad-box).'
            );
            const btnAddCos = document.getElementById('btnAddCosmeticRule');
            if (btnAddCos) btnAddCos.textContent = zh ? '+ 添加隐藏' : '+ Hide';
            const cList = Array.isArray(adblockCfg.cosmetic_rules) ? adblockCfg.cosmetic_rules : [];
            renderDomainTable('cosmeticRulesList', cList, zh ? '暂无自定义页面元素屏蔽规则。' : 'No custom element-blocking rules yet.', (rule) => {
                sendIpc({ type: 'ADBLOCK_REMOVE_COSMETIC_RULE', rule });
                showToast(zh ? '已移除元素屏蔽规则' : 'Removed element-blocking rule');
            });
        }

        const JS_SECURITY_RULES = [
            ['Dynamic code execution (eval / Function)', /\b(?:eval|Function)\s*\(|\b(?:setTimeout|setInterval)\s*\(\s*['"`]/i],
            ['Network request API (fetch / XHR / WS)', /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b/i],
            ['Cookie or web storage access', /document\s*\.\s*cookie|\b(?:localStorage|sessionStorage|indexedDB)\b/i],
            ['Dynamic <script> / <iframe> injection', /createElement\s*\(\s*['"`](?:script|iframe)['"`]|<(?:script|iframe)\b/i],
            ['Encoded / obfuscated code (atob / escapes)', /\b(?:atob|fromCharCode)\b|(?:\\x[0-9a-f]{2}){4,}|(?:\\u[0-9a-f]{4}){4,}/i],
            ['Password / form submission interception', /type\s*=\s*['"]?password|addEventListener\s*\(\s*['"]submit['"]/i],
            ['Browser IPC / bridge probing', /\bwindow\s*\.\s*ipc\b|__fynexo_|__TAURI_/i]
        ];
        const CSS_SECURITY_RULES = [
            ['External URL or @import in CSS', /@import\b|url\s*\(\s*['"]?\s*(?:https?:|\/\/)/i],
            ['Legacy CSS script expression', /expression\s*\(|-moz-binding\s*:/i]
        ];

        function auditExtensionPayload(css, js, domain) {
            const warnings = [];
            const cssText = String(css || '');
            const jsText = String(js || '');
            const domText = String(domain || '*').trim() || '*';

            if (jsText.trim()) {
                JS_SECURITY_RULES.forEach(([label, re]) => {
                    if (re.test(jsText)) warnings.push(label);
                });
                if (domText === '*') {
                    warnings.push('Wildcard domain (*) combined with JS');
                }
                const lines = jsText.split(/\r?\n/);
                if (lines.some(line => line.length > 600)) {
                    warnings.push('Long minified/single-line JS (>600 chars)');
                }
            }
            if (cssText.trim()) {
                CSS_SECURITY_RULES.forEach(([label, re]) => {
                    if (re.test(cssText)) warnings.push(label);
                });
            }

            return {
                hasWarnings: warnings.length > 0,
                warnings,
                summary: warnings.join('; '),
                statusValue: warnings.length > 0 ? 'warning' : 'unverified'
            };
        }

        function renderAuditBanner(el, audit, mode) {
            if (!el) return;
            const zh = isZh();
            el.classList.remove('warn', 'clean');
            if (audit && audit.hasWarnings) {
                el.classList.add('warn');
                const prefix = mode === 'upload'
                    ? (zh ? '警告 — 上传后数据库将标为 warning：' : 'Warning — upload will be flagged as "warning" in database: ')
                    : (zh ? '安全提示 — 启用前请核对代码：' : 'Security Warning — review source carefully before enabling: ');
                el.textContent = prefix + audit.warnings.join(' · ');
            } else {
                el.classList.add('clean');
                el.textContent = mode === 'upload'
                    ? (zh ? '安全检测通过 — 上传后将进入 unverified 待审队列。' : 'Security check: Clean — upload enters queue as "unverified".')
                    : (zh ? '安全检测通过 — 未发现高风险接口调用。' : 'Security check: Clean — no suspicious patterns detected.');
            }
        }

        function renderSiteRulesList() {
            const zh = isZh();
            const listEl = document.getElementById('rulesList');
            listEl.textContent = '';

            if (siteRules.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = zh
                    ? '暂无自定义 CSS/JS 扩展规则。点击「+ 新建扩展」或前往「Cloud Store」安装。'
                    : 'No custom CSS/JS extensions configured. Click "+ Add Extension" or install from Cloud Store.';
                listEl.appendChild(empty);
                updateExtensionNavCount();
                return;
            }

            const frag = document.createDocumentFragment();
            siteRules.forEach((rule, idx) => {
                const audit = auditExtensionPayload(rule.css, rule.js, rule.domain);
                const row = document.createElement('div');
                row.className = 'rc-row';
                if (idx === siteRules.length - 1) row.style.borderBottom = 'none';

                const left = document.createElement('div');
                left.className = 'rc-left';
                const domBadge = document.createElement('span');
                domBadge.className = 'rc-badge';
                domBadge.textContent = rule.domain || '*';
                left.appendChild(domBadge);
                const isUserscript = !!(rule.js && /\/\/\s*==UserScript==|\bGM(?:_|\.[a-z])/.test(rule.js));
                if (isUserscript) {
                    const sfBadge = document.createElement('span');
                    sfBadge.className = 'rc-badge';
                    sfBadge.textContent = 'ScriptForge';
                    left.appendChild(sfBadge);
                }
                if (audit.hasWarnings) {
                    const warnTag = document.createElement('span');
                    warnTag.className = 'sec-audit-badge warn';
                    warnTag.textContent = 'Warning';
                    warnTag.title = audit.summary;
                    left.appendChild(warnTag);
                }

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = rule.name || rule.id;
                mid.appendChild(nm);

                const tags = [];
                if (rule.css && rule.css.trim()) tags.push('CSS');
                if (rule.js && rule.js.trim()) tags.push('JS');
                const verStr = rule.version ? String(rule.version).trim() : '';
                if (tags.length > 0 || verStr) {
                    const tagTxt = document.createElement('span');
                    tagTxt.className = 'rc-tpl';
                    const kindLabel = tags.join(' + ');
                    const verLabel = verStr ? (/^v/i.test(verStr) ? verStr : `v${verStr}`) : '';
                    tagTxt.textContent = [kindLabel, verLabel].filter(Boolean).join(' · ');
                    mid.appendChild(tagTxt);
                }

                const right = document.createElement('div');
                right.className = 'rc-right';

                const sw = document.createElement('button');
                sw.type = 'button';
                sw.className = rule.enabled ? 'fnx-switch on' : 'fnx-switch';
                sw.setAttribute('role', 'switch');
                sw.setAttribute('aria-checked', rule.enabled ? 'true' : 'false');
                sw.title = rule.enabled ? (zh ? '停用规则' : 'Disable rule') : (zh ? '启用规则' : 'Enable rule');
                sw.onclick = () => {
                    rule.enabled = !rule.enabled;
                    renderSiteRulesList();
                    if (cloudLoadedOnce) renderCloudExtensions();
                    sendIpc({ type: 'SAVE_RULES', rules: siteRules });
                    showToast(`${rule.name || (zh ? '规则' : 'Rule')}: ${rule.enabled ? (zh ? '已启用' : 'Enabled') : (zh ? '已停用' : 'Disabled')}`);
                };

                const pubBtn = document.createElement('button');
                pubBtn.type = 'button';
                pubBtn.className = 'action-btn compact';
                pubBtn.textContent = zh ? '发布' : 'Publish';
                pubBtn.title = zh ? '上传扩展到 Supabase 云商店（需审核通过后公开）' : 'Upload extension to Supabase Cloud Store (starts as unverified)';
                pubBtn.onclick = () => openPublishPanel(rule);

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'action-btn compact';
                editBtn.textContent = zh ? '编辑' : 'Edit';
                editBtn.onclick = () => openRuleEditor(rule);

                right.appendChild(pubBtn);
                right.appendChild(editBtn);
                right.appendChild(sw);
                right.appendChild(createCompactDeleteBtn(zh ? '删除规则' : 'Delete rule', () => {
                    siteRules = siteRules.filter(x => x.id !== rule.id);
                    renderSiteRulesList();
                    if (cloudLoadedOnce) renderCloudExtensions();
                    sendIpc({ type: 'SAVE_RULES', rules: siteRules });
                    showToast(zh ? '已删除扩展规则' : 'Deleted rule');
                }));

                row.appendChild(left);
                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });

            listEl.appendChild(frag);
            updateExtensionNavCount();
        }

        function updateExtensionNavCount() {
            const navBadge = document.getElementById('extNavCount');
            if (!navBadge) return;
            let active = 0;
            BUILTIN_EXTENSION_GROUPS.forEach((group) => {
                group.items.forEach((item) => {
                    if (item.get()) active += 1;
                });
            });
            const customEnabled = Array.isArray(siteRules)
                ? siteRules.filter(r => r && r.enabled).length
                : 0;
            const chromeEnabled = Array.isArray(chromeExtensions)
                ? chromeExtensions.filter(e => e && e.enabled).length
                : 0;
            navBadge.textContent = String(active + customEnabled + chromeEnabled);
        }

        // =========================================================================
        // Supabase Cloud Extensions (On-Demand Catalog + Single-Item Download)
        // =========================================================================
        let cloudCatalog = [];
        let cloudLoadedOnce = false;
        let cloudLoading = false;

        function getSupabaseCreds() {
            let stored = {};
            try {
                stored = JSON.parse(localStorage.getItem(SUPABASE_STORAGE_KEY) || '{}') || {};
            } catch (_) {}
            const url = (SUPABASE_CONFIG.url || stored.url || '').trim().replace(/\/+$/, '');
            const anonKey = (SUPABASE_CONFIG.anonKey || stored.anonKey || '').trim();
            const schema = (SUPABASE_CONFIG.schema || stored.schema || 'public').trim() || 'public';
            const table = (SUPABASE_CONFIG.table || stored.table || 'extensions').trim() || 'extensions';
            return { url, anonKey, schema, table, isConfigured: Boolean(url && anonKey) };
        }

        async function supabaseRequest(path, options) {
            const creds = getSupabaseCreds();
            if (!creds.isConfigured) {
                throw new Error('Supabase API URL & Anon Key are not configured yet.');
            }
            const opts = options || {};
            const method = String(opts.method || 'GET').toUpperCase();
            const profileHeaders = {};
            if (creds.schema && creds.schema !== 'public') {
                profileHeaders['Accept-Profile'] = creds.schema;
                if (method !== 'GET' && method !== 'HEAD') {
                    profileHeaders['Content-Profile'] = creds.schema;
                }
            }
            const headers = Object.assign({
                apikey: creds.anonKey,
                Authorization: 'Bearer ' + creds.anonKey,
                'Content-Type': 'application/json'
            }, profileHeaders, opts.headers || {});
            const res = await fetch(`${creds.url}/rest/v1/${creds.table}${path}`, Object.assign({}, opts, { headers }));
            if (!res.ok) {
                const text = await res.text().catch(() => '');
                throw new Error(`HTTP ${res.status}${text ? ': ' + text.slice(0, 140) : ''}`);
            }
            const raw = await res.text();
            return raw ? JSON.parse(raw) : [];
        }

        function setCloudHint(msg) {
            const el = document.getElementById('cloudStatusHint');
            if (el) el.textContent = msg;
        }

        function syncCloudConfigInputs() {
            const creds = getSupabaseCreds();
            const urlEl = document.getElementById('inputSupabaseUrl');
            const keyEl = document.getElementById('inputSupabaseKey');
            const schemaEl = document.getElementById('inputSupabaseSchema');
            const tableEl = document.getElementById('inputSupabaseTable');
            const card = document.getElementById('cloudConfigCard');
            if (urlEl && !urlEl.value) urlEl.value = creds.url;
            if (keyEl && !keyEl.value) keyEl.value = creds.anonKey;
            if (schemaEl && !schemaEl.value) schemaEl.value = creds.schema;
            if (tableEl && !tableEl.value) tableEl.value = creds.table;
            if (card && !creds.isConfigured) card.classList.add('open');
        }

        function renderCloudExtensions() {
            const zh = isZh();
            const listEl = document.getElementById('cloudExtList');
            if (!listEl) return;
            listEl.textContent = '';

            const creds = getSupabaseCreds();
            if (!creds.isConfigured) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = zh
                    ? '尚未连接 Supabase API。请构建前配置 .env.local，或在上方「API 配置」填入 URL 与 Anon Key。'
                    : 'Supabase API not connected. Configure .env.local before build or enter your URL & Anon Key in API Config above.';
                listEl.appendChild(empty);
                return;
            }

            if (cloudLoading) {
                const loadingRow = document.createElement('div');
                loadingRow.className = 'rc-row-empty';
                loadingRow.style.borderBottom = 'none';
                loadingRow.textContent = zh ? '正在从 Supabase 获取云端扩展列表…' : 'Fetching extension catalog metadata from Supabase...';
                listEl.appendChild(loadingRow);
                return;
            }

            const q = (document.getElementById('inputCloudSearch')?.value || '').trim().toLowerCase();
            const cat = (document.getElementById('selectCloudCategory')?.value || 'all').toLowerCase();
            const filtered = cloudCatalog.filter((item) => {
                if (cat !== 'all' && (item.category || 'custom').toLowerCase() !== cat) return false;
                if (!q) return true;
                const hay = `${item.name || ''} ${item.domain || ''} ${item.description || ''} ${item.author || ''}`.toLowerCase();
                return hay.includes(q);
            });

            if (filtered.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = cloudCatalog.length === 0
                    ? (zh ? '云商店暂无已验证扩展，请点击「刷新」或上传分享一个。' : 'No verified extensions found in Supabase yet. Click Refresh or upload one above.')
                    : (zh ? '没有匹配当前筛选条件的扩展。' : 'No matching extensions for the current filter.');
                listEl.appendChild(empty);
                return;
            }

            const frag = document.createDocumentFragment();
            filtered.forEach((item, idx) => {
                const ruleId = 'cloud-' + (item.slug || item.id);
                const installedRule = siteRules.find(r => r && r.id === ruleId);

                const row = document.createElement('div');
                row.className = 'rc-row';
                if (idx === filtered.length - 1) row.style.borderBottom = 'none';

                const left = document.createElement('div');
                left.className = 'rc-left';
                const domBadge = document.createElement('span');
                domBadge.className = 'rc-badge';
                domBadge.textContent = item.domain || '*';
                left.appendChild(domBadge);

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = item.name || item.slug || 'Extension';
                mid.appendChild(nm);

                const sizeKb = item.size_bytes ? `${Math.max(1, Math.round(item.size_bytes / 1024))} KB` : '';
                const metaParts = [item.category || 'custom', item.version ? `v${item.version}` : '', sizeKb, item.author ? `@${item.author}` : ''].filter(Boolean);
                if (item.description || metaParts.length) {
                    const descEl = document.createElement('span');
                    descEl.className = 'cloud-desc';
                    descEl.textContent = [metaParts.join(' · '), item.description || ''].filter(Boolean).join(' — ');
                    descEl.title = descEl.textContent;
                    mid.appendChild(descEl);
                }

                const right = document.createElement('div');
                right.className = 'rc-right';

                const inspBtn = document.createElement('button');
                inspBtn.type = 'button';
                inspBtn.className = 'action-btn compact';
                inspBtn.textContent = zh ? '查源码' : 'Inspect';
                inspBtn.title = zh ? '查看 CSS/JS 源码并执行本地安全审计' : 'Inspect CSS/JS source and run local security check';
                inspBtn.onclick = () => inspectCloudExtension(item, inspBtn);
                right.appendChild(inspBtn);

                if (installedRule) {
                    const cloudVer = item.version ? String(item.version) : '';
                    const localVer = installedRule.version ? String(installedRule.version) : '';
                    if (cloudVer && localVer !== cloudVer) {
                        const updBtn = document.createElement('button');
                        updBtn.type = 'button';
                        updBtn.className = 'action-btn compact';
                        updBtn.textContent = zh ? '更新' : 'Update';
                        updBtn.title = zh ? `从 ${localVer || '旧版'} 更新到 v${cloudVer}` : `Update from ${localVer || 'legacy'} to v${cloudVer}`;
                        updBtn.onclick = () => installCloudExtension(item, updBtn, false);
                        right.appendChild(updBtn);
                    }

                    const sw = document.createElement('button');
                    sw.type = 'button';
                    sw.className = installedRule.enabled ? 'fnx-switch on' : 'fnx-switch';
                    sw.setAttribute('role', 'switch');
                    sw.setAttribute('aria-checked', installedRule.enabled ? 'true' : 'false');
                    sw.title = installedRule.enabled ? (zh ? '停用扩展' : 'Disable extension') : (zh ? '启用扩展' : 'Enable extension');
                    sw.onclick = () => {
                        installedRule.enabled = !installedRule.enabled;
                        renderSiteRulesList();
                        renderCloudExtensions();
                        sendIpc({ type: 'SAVE_RULES', rules: siteRules });
                        showToast(`${installedRule.name}: ${installedRule.enabled ? (zh ? '已启用' : 'Enabled') : (zh ? '已停用' : 'Disabled')}`);
                    };

                    const rmBtn = document.createElement('button');
                    rmBtn.type = 'button';
                    rmBtn.className = 'action-btn compact';
                    rmBtn.textContent = zh ? '卸载' : 'Remove';
                    rmBtn.onclick = () => {
                        siteRules = siteRules.filter(x => x.id !== ruleId);
                        renderSiteRulesList();
                        renderCloudExtensions();
                        sendIpc({ type: 'SAVE_RULES', rules: siteRules });
                        showToast(zh ? `已移除 ${item.name}` : `Removed ${item.name}`);
                    };
                    right.appendChild(rmBtn);
                    right.appendChild(sw);
                } else {
                    const dlBtn = document.createElement('button');
                    dlBtn.type = 'button';
                    dlBtn.className = 'action-btn compact';
                    dlBtn.textContent = zh ? '安装' : 'Install';
                    dlBtn.onclick = () => installCloudExtension(item, dlBtn, false);
                    right.appendChild(dlBtn);
                }

                row.appendChild(left);
                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });

            listEl.appendChild(frag);
        }

        function refreshCloudCategorySelect() {
            const sel = document.getElementById('selectCloudCategory');
            if (!sel) return;
            const prev = sel.value || 'all';
            const cats = Array.from(new Set(cloudCatalog.map(x => (x.category || 'custom').trim()).filter(Boolean))).sort();
            sel.textContent = '';
            const allOpt = document.createElement('option');
            allOpt.value = 'all';
            allOpt.textContent = isZh() ? '全部分类' : 'All categories';
            sel.appendChild(allOpt);
            cats.forEach((c) => {
                const o = document.createElement('option');
                o.value = c;
                o.textContent = c;
                sel.appendChild(o);
            });
            sel.value = cats.includes(prev) ? prev : 'all';
        }

        async function fetchCloudCatalog(forceToast) {
            const zh = isZh();
            const creds = getSupabaseCreds();
            if (!creds.isConfigured) {
                syncCloudConfigInputs();
                renderCloudExtensions();
                if (forceToast) showToast(zh ? '请先在 API 配置填写 Supabase URL 与 Anon Key' : 'Enter Supabase URL & Anon Key first');
                return;
            }
            cloudLoading = true;
            renderCloudExtensions();
            try {
                const rows = await supabaseRequest(
                    '?select=id,slug,name,category,domain,description,author,version,size_bytes&status=eq.verified&order=downloads.desc'
                );
                cloudCatalog = Array.isArray(rows) ? rows : [];
                cloudLoadedOnce = true;
                refreshCloudCategorySelect();
                setCloudHint(zh
                    ? `已连接 · 共 ${cloudCatalog.length} 个已审核扩展（点击安装时才按需下载源码）。`
                    : `Connected · ${cloudCatalog.length} verified extension${cloudCatalog.length === 1 ? '' : 's'} (CSS/JS downloaded only on Install).`);
                if (forceToast) showToast(zh ? '云商店目录已刷新' : 'Cloud catalog refreshed');
            } catch (err) {
                setCloudHint((zh ? '云端获取失败：' : 'Supabase fetch failed: ') + (err.message || err));
                if (forceToast) showToast(zh ? '无法加载云商店目录' : 'Failed to load cloud catalog');
            } finally {
                cloudLoading = false;
                renderCloudExtensions();
            }
        }

        async function fetchExtensionPayload(meta) {
            const rows = await supabaseRequest(
                `?id=eq.${encodeURIComponent(meta.id)}&select=id,slug,name,domain,css,js,version&limit=1`
            );
            const full = Array.isArray(rows) ? rows[0] : null;
            if (!full) throw new Error('Extension payload not found');
            return full;
        }

        function commitCloudExtensionRule(meta, full) {
            const ruleId = 'cloud-' + (full.slug || full.id);
            const existingIdx = siteRules.findIndex(r => r && r.id === ruleId);
            const prevEnabled = existingIdx >= 0 ? !!siteRules[existingIdx].enabled : true;
            const ruleVer = full.version || meta.version || '1.0.0';
            const ruleObj = {
                id: ruleId,
                name: full.name || meta.name || 'Cloud Extension',
                domain: full.domain || meta.domain || '*',
                enabled: prevEnabled,
                version: String(ruleVer),
                css: full.css || '',
                js: full.js || ''
            };
            if (existingIdx >= 0) siteRules[existingIdx] = ruleObj;
            else siteRules.push(ruleObj);

            renderSiteRulesList();
            renderCloudExtensions();
            sendIpc({ type: 'SAVE_RULES', rules: siteRules });
            showToast(isZh()
                ? `${existingIdx >= 0 ? '已更新' : '已安装'}：${ruleObj.name} (v${ruleObj.version})`
                : `${existingIdx >= 0 ? 'Updated' : 'Installed'}: ${ruleObj.name} (v${ruleObj.version})`);
        }

        function openCloudInspector(meta, full, audit) {
            const zh = isZh();
            const panel = document.getElementById('cloudInspectorPanel');
            if (!panel) return;
            document.getElementById('inspExtTitle').textContent = full.name || meta.name || (zh ? '扩展源码审查' : 'Extension Source');
            const sizeKb = `${Math.max(1, Math.round(new Blob([full.css || '', full.js || '']).size / 1024))} KB`;
            document.getElementById('inspExtMeta').textContent = [
                full.domain || meta.domain || '*',
                full.version ? `v${full.version}` : '',
                meta.author ? `@${meta.author}` : '',
                sizeKb
            ].filter(Boolean).join(' · ');

            const badge = document.getElementById('inspAuditBadge');
            badge.classList.remove('warn', 'clean');
            badge.classList.add(audit.hasWarnings ? 'warn' : 'clean');
            badge.textContent = audit.hasWarnings ? (zh ? `警告 (${audit.warnings.length})` : `Warning (${audit.warnings.length})`) : (zh ? '安全' : 'Clean');
            renderAuditBanner(document.getElementById('inspAuditBanner'), audit, 'inspect');

            document.getElementById('inspExtCss').value = (full.css && full.css.trim()) ? full.css : '/* No CSS */';
            document.getElementById('inspExtJs').value = (full.js && full.js.trim()) ? full.js : '// No JS';

            const ruleId = 'cloud-' + (full.slug || full.id);
            const installedRule = siteRules.find(r => r && r.id === ruleId);
            const instBtn = document.getElementById('btnInspInstall');
            const cloudVer = full.version || meta.version || '';
            const needsUpdate = installedRule && cloudVer && String(installedRule.version || '') !== String(cloudVer);
            if (audit.hasWarnings) {
                instBtn.textContent = needsUpdate ? (zh ? '信任并更新' : 'Trust & Update') : (zh ? '信任并安装' : 'Trust & Install');
            } else if (needsUpdate) {
                instBtn.textContent = zh ? '更新' : 'Update';
            } else if (installedRule) {
                instBtn.textContent = zh ? '重新安装' : 'Reinstall';
            } else {
                instBtn.textContent = zh ? '安装' : 'Install';
            }
            instBtn.disabled = false;
            instBtn.onclick = () => {
                commitCloudExtensionRule(meta, full);
                panel.classList.remove('open');
            };

            panel.classList.add('open');
            panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        async function inspectCloudExtension(meta, btn) {
            if (!meta || !meta.id) return;
            const zh = isZh();
            const prevLabel = btn ? btn.textContent : (zh ? '查源码' : 'Inspect');
            if (btn) {
                btn.disabled = true;
                btn.textContent = zh ? '加载中…' : 'Loading...';
            }
            try {
                const full = await fetchExtensionPayload(meta);
                const audit = auditExtensionPayload(full.css, full.js, full.domain);
                openCloudInspector(meta, full, audit);
            } catch (err) {
                showToast((zh ? '源码查看失败：' : 'Inspect failed: ') + (err.message || err));
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = prevLabel;
                }
            }
        }

        async function installCloudExtension(meta, btn, forceTrust) {
            if (!meta || !meta.id) return;
            const zh = isZh();
            const prevLabel = btn ? btn.textContent : (zh ? '安装' : 'Install');
            if (btn) {
                btn.disabled = true;
                btn.textContent = zh ? '下载中…' : 'Downloading...';
            }
            try {
                const full = await fetchExtensionPayload(meta);
                const audit = auditExtensionPayload(full.css, full.js, full.domain);
                if (audit.hasWarnings && !forceTrust) {
                    openCloudInspector(meta, full, audit);
                    showToast(zh ? '检测到高风险脚本调用 — 请核对源码后再确认安装' : 'Security Warning detected — review source before installing');
                    if (btn) {
                        btn.disabled = false;
                        btn.textContent = prevLabel;
                    }
                    return;
                }
                commitCloudExtensionRule(meta, full);
            } catch (err) {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = prevLabel;
                }
                showToast((zh ? '安装失败：' : 'Install failed: ') + (err.message || err));
            }
        }

        function updatePublishAuditPreview() {
            const domain = document.getElementById('pubExtDomain')?.value || '*';
            const css = document.getElementById('pubExtCss')?.value || '';
            const js = document.getElementById('pubExtJs')?.value || '';
            const audit = auditExtensionPayload(css, js, domain);
            renderAuditBanner(document.getElementById('publishAuditPreview'), audit, 'upload');
            return audit;
        }

        function openPublishPanel(prefillRule) {
            const cloudTab = document.querySelector('#extSubTabs .seg-btn[data-subpane="pane-ext-cloud"]');
            if (cloudTab) cloudTab.click();
            syncCloudConfigInputs();
            const panel = document.getElementById('publishExtPanel');
            if (!panel) return;
            panel.classList.add('open');
            document.getElementById('pubExtName').value = (prefillRule && prefillRule.name) || '';
            document.getElementById('pubExtDomain').value = (prefillRule && prefillRule.domain) || '*';
            document.getElementById('pubExtAuthor').value = document.getElementById('pubExtAuthor').value || '';
            document.getElementById('pubExtCategory').value = document.getElementById('pubExtCategory').value || 'community';
            document.getElementById('pubExtDesc').value = (prefillRule && prefillRule.name)
                ? `${prefillRule.name} (${prefillRule.domain || '*'})`
                : '';
            document.getElementById('pubExtCss').value = (prefillRule && prefillRule.css) || '';
            document.getElementById('pubExtJs').value = (prefillRule && prefillRule.js) || '';
            updatePublishAuditPreview();
            document.getElementById('pubExtName').focus();
        }

        async function submitPublishedExtension() {
            const zh = isZh();
            const creds = getSupabaseCreds();
            if (!creds.isConfigured) {
                syncCloudConfigInputs();
                showToast(zh ? '请先在 API 配置填写 Supabase URL 与 Anon Key' : 'Set Supabase URL & Anon Key in API Config first');
                return;
            }
            const name = document.getElementById('pubExtName').value.trim();
            const domain = document.getElementById('pubExtDomain').value.trim() || '*';
            const author = document.getElementById('pubExtAuthor').value.trim() || 'community';
            const category = document.getElementById('pubExtCategory').value.trim() || 'community';
            const description = document.getElementById('pubExtDesc').value.trim() || `Submitted from Fynexo (${domain})`;
            const css = document.getElementById('pubExtCss').value;
            const js = document.getElementById('pubExtJs').value;

            if (!name) return showToast(zh ? '请输入扩展名称' : 'Enter an extension name');
            if (!css.trim() && !js.trim()) return showToast(zh ? '请填写至少一段 CSS 或 JS 代码' : 'Provide CSS or JS to upload');
            const payloadBytes = new Blob([css, js]).size;
            if (payloadBytes > 100 * 1024) {
                return showToast(zh
                    ? `CSS + JS 体积超出 100 KB 上限 (${Math.ceil(payloadBytes / 1024)} KB)`
                    : `CSS + JS exceeds 100 KB limit (${Math.ceil(payloadBytes / 1024)} KB)`);
            }

            const audit = auditExtensionPayload(css, js, domain);
            const btn = document.getElementById('btnSubmitPublish');
            const prevText = btn ? btn.textContent : (zh ? '提交审核' : 'Submit for verification');
            if (btn) {
                btn.disabled = true;
                btn.textContent = zh ? '上传中…' : 'Uploading...';
            }
            try {
                const slugBase = name
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]+/g, '-')
                    .replace(/^-|-$/g, '') || 'custom-ext';
                const corePayload = {
                    slug: `${slugBase}-${Date.now().toString(36)}`,
                    name,
                    category,
                    domain,
                    description,
                    author,
                    version: '1.0.0',
                    css,
                    js,
                    status: audit.statusValue
                };
                const fullPayload = Object.assign({}, corePayload, {
                    size_bytes: payloadBytes,
                    security_warning: audit.summary
                });
                try {
                    await supabaseRequest('', {
                        method: 'POST',
                        headers: { Prefer: 'return=minimal' },
                        body: JSON.stringify(fullPayload)
                    });
                } catch (postErr) {
                    const msg = String(postErr && postErr.message ? postErr.message : postErr);
                    if (/PGRST204|column/i.test(msg)) {
                        await supabaseRequest('', {
                            method: 'POST',
                            headers: { Prefer: 'return=minimal' },
                            body: JSON.stringify(corePayload)
                        });
                    } else {
                        throw postErr;
                    }
                }
                document.getElementById('publishExtPanel').classList.remove('open');
                if (audit.hasWarnings) {
                    showToast(zh
                        ? `已上传 "${name}"（数据库已标为 Warning，需人工重点审核）`
                        : `Uploaded "${name}" (flagged Warning for review)`);
                } else {
                    showToast(zh
                        ? `已上传 "${name}"（状态：unverified），验证通过后将在 Cloud Store 显示`
                        : `Uploaded "${name}" (status: unverified), visible in Cloud Store after review`);
                }
            } catch (err) {
                showToast((zh ? '上传失败：' : 'Upload failed: ') + (err.message || err));
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = prevText;
                }
            }
        }

        const BUILTIN_EXTENSION_GROUPS = [
            {
                title: 'Workspace & Reading',
                titleZh: '工作区与阅读工具',
                items: [
                    {
                        key: 'ext_side_panel',
                        name: 'Side Panel & Web Dock',
                        nameZh: '分屏侧边栏 & 便签',
                        mem: 'WebView + Notes',
                        memZh: '分屏网页',
                        desc: 'Split-screen side drawer iframe & scratchpad (Alt+S). Unmounted until enabled.',
                        descZh: '按 Alt+S 在屏幕右侧分屏打开第二个网页或随手记便签，关闭时零内存占用。',
                        get: () => !!config.ext_side_panel,
                        set: (next) => { config.ext_side_panel = next; }
                    },
                    {
                        key: 'ext_reader_mode',
                        name: 'Reader Mode',
                        nameZh: '纯净阅读模式',
                        mem: 'DOM Scanner',
                        memZh: '文章精排',
                        desc: 'Automatic article extraction & clean reading view (Alt+R). Skips page scans when off.',
                        descZh: '按 Alt+R 自动提取长文章正文、调大字号去广告，让你像看电子书一样安静阅读。',
                        get: () => !!config.ext_reader_mode,
                        set: (next) => { config.ext_reader_mode = next; }
                    },
                    {
                        key: 'ext_mouse_gestures',
                        name: 'Mouse Gestures (Right-Click Drag)',
                        nameZh: '右键鼠标手势',
                        mem: 'HUD Canvas',
                        memZh: '效率手势',
                        desc: 'Hold right mouse button & drag on desktop pages (← Back, → Forward, ↓→ Close tab, ↑↓ Reload).',
                        descZh: '电脑端按住鼠标右键轻滑即可控制网页：← 后退、→ 前进、↓→ 关标签、↑↓ 刷新。',
                        get: () => config.ext_mouse_gestures !== false,
                        set: (next) => { config.ext_mouse_gestures = next; }
                    }
                ]
            },
            {
                title: 'Media & Site Enhancers',
                titleZh: '视频增强与自定义脚本',
                items: [
                    {
                        key: 'ext_userscript_engine',
                        name: 'ScriptForge · Userscript Engine',
                        nameZh: 'ScriptForge · 内置用户脚本引擎',
                        mem: 'GM_* Sandbox',
                        memZh: '类油猴引擎',
                        desc: 'Runs // ==UserScript== scripts (@match/@include/@run-at) with GM_* APIs & Shield menu commands.',
                        descZh: '直接兼容 .user.js 用户脚本与 GM_* 扩展接口，可在右下角或顶部盾牌弹窗快速控制。',
                        get: () => config.ext_userscript_engine !== false,
                        set: (next) => { config.ext_userscript_engine = next; }
                    },
                    {
                        key: 'ext_yt_ad_skipper',
                        name: 'YouTube Ad Skipper',
                        nameZh: 'YouTube 视频广告自动跳过',
                        mem: 'Observer + Timer',
                        memZh: '自动跳过',
                        desc: 'Detects YouTube promo slots, clicks skip buttons, and hides ad overlays automatically.',
                        descZh: '自动检测 YouTube 广告位并帮忙点击“跳过广告”按钮，同时隐藏播放条贴片。',
                        get: () => !!config.ext_yt_ad_skipper,
                        set: (next) => { config.ext_yt_ad_skipper = next; }
                    },
                    {
                        key: 'ext_gh_harmonizer',
                        name: 'GitHub Drawer Harmonizer',
                        nameZh: 'GitHub 侧边栏高度适配',
                        mem: 'Subtree Observer',
                        memZh: '界面自适应',
                        desc: 'Aligns GitHub sticky sidebars & modal drawers beneath Fynexo topbar height.',
                        descZh: '让 GitHub 弹出的左侧导航抽屉自动避开 Fynexo 顶栏高度，防止顶部遮挡。',
                        get: () => !!config.ext_gh_harmonizer,
                        set: (next) => { config.ext_gh_harmonizer = next; }
                    },
                    {
                        key: 'ext_media_booster',
                        name: 'Media Volume Booster (300%)',
                        nameZh: '网页音量超级放大 (最高 300%)',
                        mem: 'WebAudio DSP',
                        memZh: '音量放大',
                        desc: 'Mounts WebAudio GainNode + DynamicsCompressor for >100% media amplification.',
                        descZh: '在媒体控制弹窗中开启 100%~300% 声音增益，看小声视频或电影时听得更清楚。',
                        get: () => !!config.ext_media_booster,
                        set: (next) => { config.ext_media_booster = next; }
                    }
                ]
            },
            {
                title: 'Visual & Memory Pool',
                titleZh: '夜间视觉与内存后台保活',
                items: [
                    {
                        key: 'force_dark',
                        name: 'Smart Force Dark',
                        nameZh: '智能夜间深色模式',
                        mem: 'CSS Filter',
                        memZh: '护眼夜间',
                        desc: 'Inverts bright webpages to dark while preserving images & video (Alt+Shift+D).',
                        descZh: '把刺眼的白底网页自动转为深色背景，同时保留图片和视频原始色彩（快捷键 Alt+Shift+D）。',
                        get: () => !!config.force_dark,
                        set: (next) => { config.force_dark = next; }
                    },
                    {
                        key: 'tab_cache_smooth',
                        name: 'Multi-Tab Live Keep-Alive',
                        nameZh: '多标签后台流畅保活',
                        mem: 'Smooth RAM Pool',
                        memZh: '后台保活',
                        desc: 'Keeps up to 8 background tabs warm in memory instead of discarding idle WebViews.',
                        descZh: '允许最多 8 个常用标签页留在后台保持运行（内存较充裕的电脑开启后切标签瞬间响应）。',
                        get: () => (config.tab_cache_mode || 'balanced').toLowerCase() === 'smooth',
                        set: (next) => {
                            config.tab_cache_mode = next ? 'smooth' : 'balanced';
                            config.perf_preset = 'custom';
                        }
                    }
                ]
            }
        ];

        function renderBuiltinExtensions() {
            const container = document.getElementById('builtinExtensionsList');
            if (!container) return;
            container.textContent = '';

            const zh = isZh();
            const frag = document.createDocumentFragment();

            BUILTIN_EXTENSION_GROUPS.forEach((group) => {
                const heading = document.createElement('div');
                heading.className = 'set-group-title';
                heading.textContent = zh ? (group.titleZh || group.title) : group.title;
                frag.appendChild(heading);

                group.items.forEach((item, idx) => {
                    const isOn = item.get();
                    const itemName = zh ? (item.nameZh || item.name) : item.name;
                    const itemMem = zh ? (item.memZh || item.mem) : item.mem;
                    const itemDesc = zh ? (item.descZh || item.desc) : item.desc;

                    const row = document.createElement('div');
                    row.className = 'set-row';
                    if (idx === group.items.length - 1) row.style.borderBottom = 'none';

                    const meta = document.createElement('div');
                    meta.className = 'set-meta';

                    const label = document.createElement('div');
                    label.className = 'set-label';
                    label.textContent = itemName;

                    const tag = document.createElement('span');
                    tag.className = isOn ? 'ext-mem-tag on' : 'ext-mem-tag';
                    tag.textContent = zh
                        ? (isOn ? `已开启 · ${itemMem}` : `未开启 · ${itemMem}`)
                        : (isOn ? `Active · ${itemMem}` : `Off · ${itemMem}`);
                    label.appendChild(tag);

                    const hint = document.createElement('div');
                    hint.className = 'set-hint';
                    hint.textContent = itemDesc;

                    meta.appendChild(label);
                    meta.appendChild(hint);

                    const ctrl = document.createElement('div');
                    ctrl.className = 'set-ctrl';

                    const sw = document.createElement('button');
                    sw.type = 'button';
                    sw.className = isOn ? 'fnx-switch on' : 'fnx-switch';
                    sw.setAttribute('role', 'switch');
                    sw.setAttribute('aria-checked', isOn ? 'true' : 'false');
                    sw.setAttribute('aria-label', itemName);
                    sw.onclick = () => {
                        const next = !item.get();
                        item.set(next);
                        renderBuiltinExtensions();
                        saveConfig(zh
                            ? `${itemName}：${next ? '已开启' : '已关闭'}`
                            : `${itemName}: ${next ? 'Enabled' : 'Disabled'}`);
                    };

                    ctrl.appendChild(sw);
                    row.appendChild(meta);
                    row.appendChild(ctrl);
                    frag.appendChild(row);
                });
            });

            container.appendChild(frag);
            updateExtensionNavCount();
        }

        function bytesToBase64Chunked(uint8) {
            let bin = '';
            const step = 0x4000;
            for (let i = 0; i < uint8.length; i += step) {
                bin += String.fromCharCode.apply(null, uint8.subarray(i, i + step));
            }
            return btoa(bin);
        }

        function renderChromeExtensionsPane() {
            const zh = isZh();
            const tabBtn = document.getElementById('tabBtnExtChrome');
            if (tabBtn) tabBtn.textContent = zh ? 'Chrome 扩展' : 'Chrome Extensions';
            const banner = document.getElementById('chromeExtEngineBanner');
            if (banner) {
                const wantEn = config.chrome_extensions_enabled !== false;
                if (chromeExtEngineActive) {
                    banner.className = 'sec-audit-banner clean';
                    banner.textContent = zh
                        ? 'WebView2 原生 Chrome 扩展引擎已启动：支持从 Chrome / Edge 商店直装或导入 .crx / .zip / 本地已解压目录（注意：依赖 chrome.tabs / bookmarks / sidePanel 等壳层 API 的扩展可能部分受限）。'
                        : 'WebView2 native Chrome extension engine is active: supports Web Store direct install or local .crx / .zip / unpacked folders.';
                } else {
                    banner.className = 'sec-audit-banner warn';
                    banner.textContent = wantEn
                        ? (zh ? '已开启扩展开关，请重启浏览器后加载 WebView2 扩展引擎。' : 'Extension engine enabled — restart Fynexo to activate.')
                        : (zh ? 'Chrome 扩展引擎当前在「性能与内存」中关闭（极低功耗）。可在下方预装扩展，或前往「性能与内存」开启后重启生效。' : 'Chrome extension engine is currently off in Performance settings; enable & restart to run installed extensions.');
                }
            }

            setPlainRowI18n(document.getElementById('lblChromeStoreInstall'), '从 Chrome / Edge 应用商店下载安装', 'Install from Chrome / Edge Web Store');
            setPlainRowI18n(document.getElementById('hintChromeStoreInstall'), '粘贴 Chrome 商店 / Edge 外接程序链接，或直接填入 32 位扩展 ID 一键下载解压安装。', 'Paste a Chrome Web Store / Edge Add-ons URL or 32-character extension ID to download & install directly.');
            setPlainRowI18n(document.getElementById('lblChromeLocalInstall'), '导入本地 .crx / .zip 或已解压扩展文件夹', 'Import local .crx / .zip or unpacked folder');
            setPlainRowI18n(document.getElementById('hintChromeLocalInstall'), '支持本地离线 .crx3 / .zip 包，或输入包含 manifest.json 的开发者目录路径。', 'Supports offline .crx3 / .zip archives or developer unpacked folder paths containing manifest.json.');

            const stInp = document.getElementById('inputChromeStoreUrl');
            if (stInp) stInp.placeholder = zh ? '粘贴 Chrome 商店网址或 32 位 ID（如 cjpalhdlnbpafiamejdnhcphjbkeiagm）' : 'https://chromewebstore.google.com/detail/... or 32-char ID';
            const btnInst = document.getElementById('btnInstallChromeStore');
            if (btnInst) btnInst.textContent = zh ? '下载安装' : 'Install';
            const btnStore = document.getElementById('btnOpenChromeWebStore');
            if (btnStore) btnStore.textContent = zh ? '逛 Chrome 商店' : 'Web Store';
            const btnCrx = document.getElementById('btnImportCrx');
            if (btnCrx) btnCrx.textContent = zh ? '导入 .crx / .zip' : 'Import .crx / .zip';
            const btnOpenDir = document.getElementById('btnOpenChromeExtDir');
            if (btnOpenDir) btnOpenDir.textContent = zh ? '打开扩展目录' : 'Open folder';
            const dirInp = document.getElementById('inputChromeExtDir');
            if (dirInp) dirInp.placeholder = zh ? '例如 C:\\Extensions\\my-extension（含 manifest.json）' : 'C:\\path\\to\\unpacked-extension';
            const btnDir = document.getElementById('btnInstallChromeDir');
            if (btnDir) btnDir.textContent = zh ? '加载目录' : 'Load folder';

            const listEl = document.getElementById('chromeExtensionsList');
            if (!listEl) return;
            listEl.textContent = '';
            if (!Array.isArray(chromeExtensions) || chromeExtensions.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = zh
                    ? '暂未安装任何 Chrome 扩展。逛 Chrome 商店时顶部会自动出现一键安装胶囊，也可在此粘贴商店链接或导入 .crx 文件。'
                    : 'No Chrome extensions installed yet. Paste a Web Store URL above or browse Chrome Web Store for 1-click install.';
                listEl.appendChild(empty);
                updateExtensionNavCount();
                return;
            }

            const frag = document.createDocumentFragment();
            chromeExtensions.forEach((ext) => {
                if (!ext) return;
                const row = document.createElement('div');
                row.className = 'rc-row';
                row.style.gap = '10px';

                if (ext.icon_data_url) {
                    const img = document.createElement('img');
                    img.src = ext.icon_data_url;
                    img.alt = '';
                    img.style.cssText = 'width: 22px; height: 22px; border-radius: 5px; object-fit: contain; flex-shrink: 0;';
                    row.appendChild(img);
                } else {
                    const ico = document.createElement('span');
                    ico.style.cssText = 'width: 22px; height: 22px; border-radius: 5px; background: var(--fnx-accent-bg); color: var(--fnx-accent); font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;';
                    ico.textContent = String(ext.name || 'C').trim().charAt(0).toUpperCase();
                    row.appendChild(ico);
                }

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const titleLine = document.createElement('div');
                titleLine.style.cssText = 'display: flex; align-items: center; gap: 6px; flex-wrap: wrap;';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = ext.name;
                titleLine.appendChild(nm);

                const verTag = document.createElement('span');
                verTag.className = 'ext-mem-tag' + (ext.enabled ? ' on' : '');
                verTag.textContent = `v${ext.version || '1.0'} · ~25 MB`;
                titleLine.appendChild(verTag);

                const sub = document.createElement('span');
                sub.className = 'rc-url';
                sub.textContent = ext.description || (ext.runtime_id || ext.id);
                mid.appendChild(titleLine);
                mid.appendChild(sub);
                row.appendChild(mid);

                if (ext.popup_path) {
                    const pBtn = document.createElement('button');
                    pBtn.type = 'button';
                    pBtn.className = 'action-btn compact';
                    pBtn.textContent = zh ? '弹窗' : 'Popup';
                    pBtn.onclick = () => sendIpc({ type: 'OPEN_CHROME_EXT_POPUP', id: ext.id });
                    row.appendChild(pBtn);
                }
                if (ext.options_path) {
                    const oBtn = document.createElement('button');
                    oBtn.type = 'button';
                    oBtn.className = 'action-btn compact';
                    oBtn.textContent = zh ? '选项' : 'Options';
                    oBtn.onclick = () => sendIpc({ type: 'OPEN_CHROME_EXT_OPTIONS', id: ext.id });
                    row.appendChild(oBtn);
                }

                const pinBtn = document.createElement('button');
                pinBtn.type = 'button';
                pinBtn.className = 'action-btn compact';
                pinBtn.textContent = ext.pinned ? (zh ? '已固定' : 'Pinned') : (zh ? '固定顶栏' : 'Pin');
                pinBtn.onclick = () => {
                    ext.pinned = !ext.pinned;
                    renderChromeExtensionsPane();
                    sendIpc({ type: 'PIN_CHROME_EXT', id: ext.id });
                };
                row.appendChild(pinBtn);

                const sw = document.createElement('button');
                sw.type = 'button';
                sw.className = ext.enabled ? 'fnx-switch on' : 'fnx-switch';
                sw.setAttribute('role', 'switch');
                sw.setAttribute('aria-checked', ext.enabled ? 'true' : 'false');
                sw.onclick = () => {
                    ext.enabled = !ext.enabled;
                    renderChromeExtensionsPane();
                    syncPerformanceSection();
                    sendIpc({ type: 'TOGGLE_CHROME_EXT', id: ext.id, enabled: ext.enabled });
                };
                row.appendChild(sw);

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'rc-del';
                delBtn.title = zh ? '卸载扩展' : 'Uninstall extension';
                delBtn.textContent = '×';
                delBtn.onclick = () => {
                    chromeExtensions = chromeExtensions.filter((x) => x.id !== ext.id);
                    renderChromeExtensionsPane();
                    syncPerformanceSection();
                    sendIpc({ type: 'REMOVE_CHROME_EXT', id: ext.id });
                };
                row.appendChild(delBtn);

                frag.appendChild(row);
            });
            listEl.appendChild(frag);
            updateExtensionNavCount();
        }

        function parseUserscriptHeader(jsCode) {
            const src = String(jsCode || '');
            const blockMatch = src.match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/);
            if (!blockMatch) return null;

            const meta = {
                name: '',
                version: '',
                description: '',
                author: '',
                runAt: 'document-end',
                matches: [],
                includes: [],
                grants: [],
                connects: [],
                domain: '*'
            };

            const lines = blockMatch[1].split(/\r?\n/);
            for (const rawLine of lines) {
                const lineMatch = rawLine.match(/^\s*\/\/\s*@([A-Za-z0-9_-]+)\s+(.+?)\s*$/);
                if (!lineMatch) continue;
                const key = lineMatch[1].toLowerCase();
                const val = lineMatch[2].trim();
                if (!val) continue;
                if (key === 'name' && !meta.name) meta.name = val;
                else if (key === 'version' && !meta.version) meta.version = val;
                else if (key === 'description' && !meta.description) meta.description = val;
                else if (key === 'author' && !meta.author) meta.author = val;
                else if (key === 'run-at') meta.runAt = val;
                else if (key === 'match') meta.matches.push(val);
                else if (key === 'include') meta.includes.push(val);
                else if (key === 'grant') meta.grants.push(val);
                else if (key === 'connect') meta.connects.push(val);
            }

            const patterns = meta.matches.concat(meta.includes);
            if (patterns.length > 0) {
                const hosts = new Set();
                let allSingleHost = true;
                for (const pat of patterns) {
                    if (pat === '*' || (pat.startsWith('/') && pat.endsWith('/') && pat.length > 2)) {
                        allSingleHost = false;
                        break;
                    }
                    const hostMatch = pat.match(/^(?:\*|https?\*?):\/\/([^\/?#]+)/i);
                    if (!hostMatch) {
                        allSingleHost = false;
                        break;
                    }
                    const host = hostMatch[1].replace(/:\d+$/, '').trim().toLowerCase();
                    if (!host || host === '*' || !/^(\*\.)?[a-z0-9.-]+$/.test(host) || (!host.includes('.') && host !== 'localhost')) {
                        allSingleHost = false;
                        break;
                    }
                    hosts.add(host);
                }
                if (allSingleHost && hosts.size === 1) {
                    meta.domain = Array.from(hosts)[0];
                }
            }

            return meta;
        }

        function autofillFromUserscript(jsCode, fields) {
            const meta = parseUserscriptHeader(jsCode);
            if (!meta) return null;
            if (fields.nameEl && !fields.nameEl.value.trim() && meta.name) {
                fields.nameEl.value = meta.name;
            }
            if (fields.domainEl && (!fields.domainEl.value.trim() || fields.domainEl.value.trim() === '*') && meta.domain && meta.domain !== '*') {
                fields.domainEl.value = meta.domain;
                if (typeof fields.onDomainChange === 'function') fields.onDomainChange();
            }
            if (fields.authorEl && !fields.authorEl.value.trim() && meta.author) {
                fields.authorEl.value = meta.author;
            }
            if (fields.descEl && !fields.descEl.value.trim() && meta.description) {
                fields.descEl.value = meta.description;
            }
            return meta;
        }

        function openRuleEditor(existingRule) {
            const panel = document.getElementById('ruleEditorPanel');
            panel.classList.add('open');
            if (existingRule) {
                editingRuleId = existingRule.id;
                document.getElementById('ruleNameInput').value = existingRule.name || '';
                document.getElementById('ruleDomainInput').value = existingRule.domain || '*';
                document.getElementById('ruleCssInput').value = existingRule.css || '';
                document.getElementById('ruleJsInput').value = existingRule.js || '';
            } else {
                editingRuleId = null;
                document.getElementById('ruleNameInput').value = '';
                document.getElementById('ruleDomainInput').value = '*';
                document.getElementById('ruleCssInput').value = '';
                document.getElementById('ruleJsInput').value = '';
            }
            document.getElementById('ruleNameInput').focus();
        }

        function renderKeybindsGrid() {
            const grid = document.getElementById('keybindsGrid');
            grid.textContent = '';
            const zh = isZh();
            const frag = document.createDocumentFragment();

            KEYBIND_DEFS.forEach(([actionKey, enLabel, enHint, zhLabel, zhHint], idx) => {
                const row = document.createElement('div');
                row.className = 'set-row';
                if (idx === KEYBIND_DEFS.length - 1) row.style.borderBottom = 'none';

                const meta = document.createElement('div');
                meta.className = 'set-meta';
                const lbl = document.createElement('div');
                lbl.className = 'set-label';
                lbl.textContent = zh ? (zhLabel || enLabel) : enLabel;
                const desc = document.createElement('div');
                desc.className = 'set-hint';
                desc.textContent = zh ? (zhHint || enHint) : enHint;
                meta.appendChild(lbl);
                meta.appendChild(desc);

                const ctrl = document.createElement('div');
                ctrl.className = 'set-ctrl';
                const btn = document.createElement('button');
                btn.type = 'button';
                const isRec = recordingActionKey === actionKey;
                btn.className = isRec ? 'kb-record-btn recording' : 'kb-record-btn';
                btn.textContent = isRec
                    ? (zh ? '请按下快捷键… (Esc 取消)' : 'Press keys… (Esc)')
                    : (keybinds[actionKey] || DEFAULT_KEYBINDS[actionKey] || (zh ? '未绑定' : 'Unbound'));
                btn.title = zh ? '点击后直接在键盘上按下新的组合键' : 'Click to record a new shortcut';
                btn.onclick = () => {
                    recordingActionKey = actionKey;
                    window.__fynexo_recording_keybind__ = true;
                    renderKeybindsGrid();
                };
                const curVal = keybinds[actionKey] || DEFAULT_KEYBINDS[actionKey] || '';
                const defVal = DEFAULT_KEYBINDS[actionKey] || '';
                ctrl.appendChild(btn);
                if (defVal && curVal && curVal !== defVal && !isRec) {
                    const rstBtn = document.createElement('button');
                    rstBtn.type = 'button';
                    rstBtn.className = 'action-btn compact';
                    rstBtn.textContent = zh ? '重置' : 'Reset';
                    rstBtn.title = (zh ? '恢复默认：' : 'Reset to default: ') + defVal;
                    rstBtn.onclick = () => {
                        keybinds[actionKey] = defVal;
                        renderKeybindsGrid();
                        sendIpc({ type: 'SAVE_KEYBINDS', keybinds: keybinds });
                        showToast(zh ? `已恢复默认快捷键：${defVal}` : `Reset shortcut to ${defVal}`);
                    };
                    ctrl.appendChild(rstBtn);
                }

                row.appendChild(meta);
                row.appendChild(ctrl);
                frag.appendChild(row);
            });

            grid.appendChild(frag);

            const grpBuiltin = document.getElementById('grpBuiltinKeybinds');
            if (grpBuiltin) {
                grpBuiltin.textContent = zh
                    ? '内置标准浏览器快捷键（固定 / 与 Chrome·Edge 兼容）'
                    : 'Built-in Standard Browser Shortcuts (Chrome / Edge Compatible)';
            }
            const builtinGrid = document.getElementById('builtinKeybindsGrid');
            if (builtinGrid) {
                builtinGrid.textContent = '';
                const bFrag = document.createDocumentFragment();
                BUILTIN_SHORTCUT_DEFS.forEach(([combo, enLabel, enHint, zhLabel, zhHint], idx) => {
                    const row = document.createElement('div');
                    row.className = 'set-row';
                    if (idx === BUILTIN_SHORTCUT_DEFS.length - 1) row.style.borderBottom = 'none';

                    const meta = document.createElement('div');
                    meta.className = 'set-meta';
                    const lbl = document.createElement('div');
                    lbl.className = 'set-label';
                    lbl.textContent = zh ? (zhLabel || enLabel) : enLabel;
                    const desc = document.createElement('div');
                    desc.className = 'set-hint';
                    desc.textContent = zh ? (zhHint || enHint) : enHint;
                    meta.appendChild(lbl);
                    meta.appendChild(desc);

                    const ctrl = document.createElement('div');
                    ctrl.className = 'set-ctrl';
                    const badge = document.createElement('span');
                    badge.className = 'kb-record-btn';
                    badge.style.pointerEvents = 'none';
                    badge.style.opacity = '0.84';
                    badge.style.cursor = 'default';
                    badge.textContent = combo;
                    ctrl.appendChild(badge);

                    row.appendChild(meta);
                    row.appendChild(ctrl);
                    bFrag.appendChild(row);
                });
                builtinGrid.appendChild(bFrag);
            }
        }

        window.addEventListener('keydown', (e) => {
            if (!recordingActionKey) return;
            e.preventDefault();
            e.stopPropagation();

            if (e.key === 'Escape') {
                recordingActionKey = null;
                window.__fynexo_recording_keybind__ = false;
                renderKeybindsGrid();
                return;
            }
            if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

            const parts = [];
            if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
            if (e.altKey) parts.push('Alt');
            if (e.shiftKey && e.key !== '+' && e.key !== '=') parts.push('Shift');

            let k = e.key;
            if (k === ' ') k = 'Space';
            else if (k === '+') k = '=';
            else if (k.length === 1) k = k.toUpperCase();

            parts.push(k);
            const combo = parts.join('+');
            const conflictKey = Object.keys(keybinds).find(
                (ak) => ak !== recordingActionKey && String(keybinds[ak] || '').toLowerCase() === combo.toLowerCase()
            );
            keybinds[recordingActionKey] = combo;
            recordingActionKey = null;
            window.__fynexo_recording_keybind__ = false;
            renderKeybindsGrid();
            sendIpc({ type: 'SAVE_KEYBINDS', keybinds: keybinds });
            if (conflictKey) {
                showToast(isZh() ? `已绑定 ${combo}（注意：与「${conflictKey}」快捷键冲突）` : `Bound ${combo} (Warning: conflicts with ${conflictKey})`);
            } else {
                showToast(isZh() ? `已绑定快捷键：${combo}` : `Bound shortcut: ${combo}`);
            }
        }, true);

        const SECTION_I18N = {
            'sec-appearance': {
                navZh: '主题与配色',
                navEn: 'Appearance',
                titleZh: '主题与配色',
                titleEn: 'Appearance',
                descZh: '直接挑选一个喜欢的皮肤主题，或开启“自定义调色盘”自由调整颜色。',
                descEn: 'Pick a built-in palette or import *.json themes.'
            },
            'sec-styles': {
                navZh: '界面与起始页',
                navEn: 'Component studio',
                titleZh: '界面布局与新标签页样式',
                titleEn: 'Component studio',
                prefixZh: '可视化调整顶栏/侧边栏与新标签页外观，或在右侧直接编辑 ',
                prefixEn: 'Tune chrome geometry visually or inspect raw '
            },
            'sec-general': {
                navZh: '浏览与习惯',
                navEn: 'Browsing & tabs',
                titleZh: '浏览与基础习惯',
                titleEn: 'Browsing & tabs',
                descZh: '设置新标签页打开地址、网页默认大小、窗口架构，以及重启是否恢复网页。',
                descEn: 'Homepage, User-Agent spoofing, page zoom, window architecture, and session restore.'
            },
            'sec-performance': {
                navZh: '性能与内存',
                navEn: 'Performance',
                titleZh: '性能调优与内存管理',
                titleEn: 'Performance & RAM',
                descZh: '像游戏画质一样一键选择「极低 / 低 / 一般 / 高」，或精细微调每一项耗能参数并实时预览预估 RAM。',
                descEn: 'Pick a game-style resource preset or fine-tune memory, sleeping tabs, and GPU effects with live RAM estimates.'
            },
            'sec-modes': {
                navZh: '场景模式与自动切换',
                navEn: 'Contextual modes',
                titleZh: '场景模式与网站自动切换',
                titleEn: 'Contextual Modes & Auto-Triggers',
                descZh: '为开发、学习、影音等不同场景定制专属功能开关，并设定进入哪些网站（如 localhost）时自动切换到该模式。',
                descEn: 'Configure per-mode feature switches and auto-trigger domain patterns (e.g. auto-enter Developer Mode on localhost).'
            },
            'sec-search': {
                navZh: '搜索与 !指令',
                navEn: 'Search & !bangs',
                titleZh: '搜索引擎与 !快捷指令',
                titleEn: 'Search & !bangs',
                descZh: '切换默认搜索引擎，或在地址栏用 !b 搜 B 站、!tr 翻译等快速搜索指令。',
                descEn: 'Pick a default search engine or define custom !bang quick-search triggers.'
            },
            'sec-bookmarks': {
                navZh: '常用网站',
                navEn: 'Shortcuts',
                titleZh: '常用网站快捷卡片',
                titleEn: 'Shortcuts'
            },
            'sec-shortcuts': {
                navZh: '键盘快捷键',
                navEn: 'Keybinds',
                titleZh: '键盘快捷键',
                titleEn: 'Keybinds',
                descZh: '点击右侧任意按键框，直接在键盘上按下新的组合键即可完成改键。',
                descEn: 'Click any keycap on the right and press your combination to rebind in config/keybinds.json.'
            },
            'sec-rules': {
                navZh: '广告拦截盾',
                navEn: 'Adblock shield',
                titleZh: '广告与追踪拦截盾',
                titleEn: 'Adblock shield',
                descZh: '内置核心拦截 + EasyList/Hosts 在线规则订阅 + 网页右键点选屏蔽元素。',
                descEn: 'Core network adblock, EasyList/Hosts filter subscriptions, and permanent Element Picker rules.'
            },
            'sec-passwords': {
                navZh: '密码库',
                navEn: 'Passwords',
                titleZh: '加密密码库与自动填充',
                titleEn: 'Passwords & Vault',
                descZh: '本地加密存储（Windows DPAPI + HMAC-SHA256），支持自动填充、强密码生成与 Chrome/Edge CSV 导入导出。',
                descEn: 'Encrypted local credential vault (DPAPI + HMAC-SHA256) with click-to-fill, strong generator, and CSV import/export.'
            },
            'sec-privacy': {
                navZh: '隐私与备份',
                navEn: 'Privacy & data',
                titleZh: '隐私、清理与整包备份',
                titleEn: 'Privacy & data',
                descZh: '开启无痕模式、清理浏览历史与缓存，或一键导出所有个性化设置。',
                descEn: 'Incognito mode, browsing history, cache/cookies cleanup, profile paths, and setup backup.'
            },
            'sec-extensions': {
                navZh: '扩展与脚本',
                navEn: 'Extensions',
                titleZh: '扩展程序与 ScriptForge 脚本',
                titleEn: 'Extensions & ScriptForge',
                descZh: '所有扩展按需开启（关闭时零内存占用），并支持 Chrome 扩展、用户脚本引擎与社区云商店。',
                descEn: 'Opt-in memory-heavy modules (off by default), Chrome extensions, custom scripts, & on-demand cloud store.'
            }
        };

        const VISUAL_ROW_I18N = {
            qsDeskTopToggle: ['显示桌面端顶部栏', 'Show desktop topbar', '控制电脑端页面最上方的浏览栏是否显示（关闭即进入无边框极简模式）。'],
            qsTopbarLayout: ['顶栏 / 侧边栏布局方式', 'Header layout & shortcuts bar', '选双栏、单行紧凑或左侧竖排标签栏，并设置收藏网站栏何时显示。'],
            qsTopbarHeight: ['顶栏与边栏尺寸', 'Topbar, titlebar & vertical sidebar dimensions', '依次设置导航条高度、顶部标签行高度与左侧竖排边栏宽度。'],
            qsAddrMode: ['地址栏显示位置与宽度', 'Address bar style, alignment & width', '选择直接在顶部输入或居中弹窗搜索，支持靠左 / 居中 / 靠右对齐。'],
            qsBtnCopyToggle: ['顶栏快捷图标开关', 'Toolbar buttons visibility', '不想让顶栏太挤时，可以随时隐藏复制网址、收藏星标、盾牌或下载图标。'],
            qsTabHeight: ['标签页大小与圆角', 'Tab geometry (height · width · radius · gap)', '自定义标签卡片的高度、宽度、圆角弧度和标签之间的间隔。'],
            qsTabDotToggle: ['网站图标与设置页宽屏模式', 'Domain monogram badge & workspace width', '开关标签上的网站小图标，以及是否让设置界面铺满较宽窗口。'],
            qsMobilePos: ['手机端底栏停靠位置', 'Mobile dock position & height', '在手机上可将控制胶囊放在底部单手操作，或放到屏幕顶部。'],
            qsNtTitle: ['起始页标题与快捷卡片列数', 'Hero title & grid columns', '保持默认“Fynexo”即显示极简大时钟；改成其他标题则会显示自定义欢迎语。'],
            qsNtSub: ['起始页副标题', 'Hero subtitle', '显示在起始页主标题下方的小字说明。'],
            qsNtClockToggle: ['起始页大时钟与小时制', 'Clock & 24-hour format', '控制是否在新标签页显示时间，以及切换 24 小时制或 12 小时制。'],
            qsNtScToggle: ['起始页显示模块', 'Start page sections', '自由控制是否在新标签页展示“常用网站卡片”和“最近访问记录”。'],
            qsNtWallpaper: ['起始页壁纸与背景遮罩', 'Start page wallpaper & overlay', '点下方色块一键换肤，也可以上传本地图片或调节背景暗度与模糊程度。']
        };

        const NO_CODE_BLOCKS = {
            unblock_copy: {
                icon: 'unlock',
                chipZh: '解除禁止复制与右键',
                chipEn: 'Unblock Copy & Right-Click',
                nameZh: '解除禁止复制与右键',
                nameEn: 'Unblock Copy & Right-Click',
                css: [
                    '/* Unblock text selection & copy */',
                    '*, *::before, *::after {',
                    '  -webkit-user-select: text !important;',
                    '  user-select: text !important;',
                    '}'
                ].join('\n'),
                jsBody: [
                    '(function () {',
                    "  'use strict';",
                    "  const events = ['copy', 'cut', 'selectstart', 'contextmenu'];",
                    '  events.forEach((evt) => {',
                    '    document.addEventListener(evt, (e) => e.stopPropagation(), true);',
                    '  });',
                    '})();'
                ].join('\n')
            },
            links_newtab: {
                icon: 'externalLink',
                chipZh: '外链强制新标签打开',
                chipEn: 'Open External Links in New Tab',
                nameZh: '外链强制新标签页打开',
                nameEn: 'Open External Links in New Tab',
                css: '',
                jsBody: [
                    '(function () {',
                    "  'use strict';",
                    '  const retarget = () => {',
                    "    document.querySelectorAll('a[href]').forEach((a) => {",
                    "      if (!/^https?:/i.test(a.href)) return;",
                    '      try {',
                    '        const u = new URL(a.href);',
                    '        if (u.origin !== window.location.origin) {',
                    "          a.target = '_blank';",
                    "          a.rel = 'noopener noreferrer';",
                    '        }',
                    '      } catch (_) {}',
                    '    });',
                    '  };',
                    '  retarget();',
                    '  new MutationObserver(retarget).observe(document.documentElement, { childList: true, subtree: true });',
                    '})();'
                ].join('\n')
            },
            clean_font: {
                icon: 'reader',
                chipZh: '舒适阅读字体与行距',
                chipEn: 'Clean Reading Typography',
                nameZh: '舒适阅读排版增强',
                nameEn: 'Clean Reading Typography',
                css: [
                    '/* Clean comfortable reading line-height */',
                    'article, main, p, li {',
                    '  line-height: 1.75 !important;',
                    '  letter-spacing: 0.01em !important;',
                    '}'
                ].join('\n'),
                jsBody: ''
            },
            scroll_top_btn: {
                icon: 'chevUp',
                chipZh: '悬浮回到顶部按钮',
                chipEn: 'Floating Back-to-Top Button',
                nameZh: '悬浮一键回到顶部',
                nameEn: 'Floating Back-to-Top Button',
                css: '',
                jsBody: [
                    '(function () {',
                    "  'use strict';",
                    "  if (document.getElementById('sf-scroll-top-btn')) return;",
                    "  const btn = document.createElement('button');",
                    "  btn.id = 'sf-scroll-top-btn';",
                    "  btn.type = 'button';",
                    "  btn.textContent = '↑';",
                    "  btn.title = 'Back to top';",
                    '  btn.style.cssText =',
                    "    'position:fixed;right:20px;bottom:76px;z-index:2147483000;width:38px;height:38px;' +",
                    "    'border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:rgba(20,20,24,0.82);' +",
                    "    'color:#fff;font-size:16px;font-weight:700;cursor:pointer;display:none;box-shadow:0 6px 18px rgba(0,0,0,0.3);';",
                    "  btn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });",
                    "  const sync = () => { btn.style.display = window.scrollY > 360 ? 'block' : 'none'; };",
                    "  window.addEventListener('scroll', sync, { passive: true });",
                    '  (document.body || document.documentElement).appendChild(btn);',
                    "  if (typeof GM_registerMenuCommand === 'function') {",
                    "    GM_registerMenuCommand('Back to top', () => window.scrollTo({ top: 0, behavior: 'smooth' }));",
                    '  }',
                    '  sync();',
                    '})();'
                ].join('\n'),
                grants: ['GM_registerMenuCommand']
            },
            hide_popups: {
                icon: 'broom',
                chipZh: '屏蔽常见悬浮弹窗遮罩',
                chipEn: 'Hide Sticky Popups & App Banners',
                nameZh: '屏蔽悬浮弹窗与 App 引导横幅',
                nameEn: 'Hide Sticky Popups & App Banners',
                css: [
                    '/* Hide common floating App download / login overlay banners */',
                    '[class*="open-in-app"], [class*="app-banner"], [class*="download-banner"],',
                    '[class*="login-modal"], [id*="app-banner"], [id*="openApp"] {',
                    '  display: none !important;',
                    '}',
                    'html, body { overflow: auto !important; }'
                ].join('\n'),
                jsBody: ''
            },
            auto_click_skip: {
                icon: 'bolt',
                chipZh: '自动点击跳过/展开按钮',
                chipEn: 'Auto-Expand / Skip Prompts',
                nameZh: '自动展开全文与跳过弹窗',
                nameEn: 'Auto-Expand / Skip Prompts',
                css: '',
                jsBody: [
                    '(function () {',
                    "  'use strict';",
                    '  const labelRe = /^(?:展开全文|阅读全文|查看全部|跳过|跳过广告|关闭广告|Read more|Show more|Skip ad)$/i;',
                    '  const scan = () => {',
                    "    document.querySelectorAll('button, a, [role=\"button\"]').forEach((el) => {",
                    "      if (el.getAttribute('data-sf-clicked')) return;",
                    "      const txt = (el.textContent || '').trim();",
                    '      if (labelRe.test(txt)) {',
                    "        el.setAttribute('data-sf-clicked', '1');",
                    '        el.click();',
                    '      }',
                    '    });',
                    '  };',
                    '  scan();',
                    '  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });',
                    '})();'
                ].join('\n')
            }
        };

        function buildUserscriptHeader(nm, domRaw, grants) {
            const cleanHost = String(domRaw || '*').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
            const matchPat = (!cleanHost || cleanHost === '*') ? '*://*/*' : `*://${cleanHost}/*`;
            const lines = [
                '// ==UserScript==',
                `// @name         ${nm || 'My ScriptForge Script'}`,
                '// @version      1.0.0',
                '// @description  Custom page enhancement powered by Fynexo ScriptForge',
                '// @author       You',
                `// @match        ${matchPat}`,
                '// @run-at       document-end'
            ];
            (grants || []).forEach((g) => {
                lines.push(`// @grant        ${g}`);
            });
            lines.push('// ==/UserScript==');
            return lines.join('\n');
        }

        function applyNoCodeBlockToInputs(blockKey, opts) {
            const block = NO_CODE_BLOCKS[blockKey];
            if (!block || !opts) return;
            const zh = isZh();
            if (opts.nameInput && !opts.nameInput.value.trim()) {
                opts.nameInput.value = zh ? block.nameZh : block.nameEn;
            }
            if (opts.domainInput && !opts.domainInput.value.trim()) {
                opts.domainInput.value = '*';
            }
            if (block.css && opts.cssInput) {
                const curCss = opts.cssInput.value || '';
                if (!curCss.includes(block.css.trim())) {
                    opts.cssInput.value = curCss.trim()
                        ? `${curCss.trimEnd()}\n\n${block.css}`
                        : block.css;
                }
            }
            if (block.jsBody && opts.jsInput) {
                const curJs = opts.jsInput.value || '';
                if (!curJs.includes(block.jsBody.trim())) {
                    if (/\/\/\s*==UserScript==/.test(curJs)) {
                        opts.jsInput.value = `${curJs.trimEnd()}\n\n${block.jsBody}\n`;
                    } else {
                        const header = buildUserscriptHeader(
                            opts.nameInput ? opts.nameInput.value.trim() : (zh ? block.nameZh : block.nameEn),
                            opts.domainInput ? opts.domainInput.value.trim() : '*',
                            block.grants
                        );
                        opts.jsInput.value = curJs.trim()
                            ? `${header}\n\n${curJs.trimEnd()}\n\n${block.jsBody}\n`
                            : `${header}\n\n${block.jsBody}\n`;
                    }
                }
            }
            if (typeof opts.onChanged === 'function') opts.onChanged();
            showToast(zh ? `已填入积木：${block.nameZh}` : `Added block: ${block.nameEn}`);
        }

        const MODE_FEATURE_DEFS = [
            ['adblock', 'shield', '广告拦截', 'Adblock Shield'],
            ['force_dark', 'moon', '智能夜间', 'Force Dark'],
            ['ext_side_panel', 'sidepanel', '侧边栏工具', 'Side Panel'],
            ['ext_reader_mode', 'reader', '纯净阅读', 'Reader Mode'],
            ['ext_gh_harmonizer', 'siteGitHub', 'GitHub 美化', 'GitHub Fix'],
            ['ext_yt_ad_skipper', 'play', 'YT 去广告', 'YT Ad Skip'],
            ['ext_media_booster', 'volumeUp', '音量增强', 'Audio Boost'],
            ['ext_userscript_engine', 'code', '油猴脚本', 'ScriptForge'],
            ['ext_mouse_gestures', 'mouse', '鼠标手势', 'Gestures'],
            ['dev_drawer_access', 'terminal', '开发者抽屉菜单', 'DevDrawer Menu'],
            ['fps_hud', 'chart', 'FPS 帧率监视', 'FPS Overlay']
        ];

        function ensureModeProfilesList() {
            if (!Array.isArray(config.mode_profiles) || config.mode_profiles.length === 0) {
                const defs = typeof DEFAULT_MODE_PROFILES !== 'undefined' ? DEFAULT_MODE_PROFILES : [];
                config.mode_profiles = JSON.parse(JSON.stringify(defs));
            }
            return config.mode_profiles;
        }

        let expandedModeIds = null;

        function renderModeProfilesSection() {
            const zh = isZh();
            const stratEl = document.getElementById('activeModeSelectGroup');
            const listEl = document.getElementById('modeProfilesContainer');
            if (!stratEl || !listEl) return;

            setPlainRowI18n(document.getElementById('lblActiveModeStrat'), '当前模式触发策略', 'Mode Activation Strategy');
            setPlainRowI18n(document.getElementById('hintActiveModeStrat'), '选“自动切换”后，进入对应模式配置的域名时将自动启用；也可以全局强制锁定在单一模式。', 'Auto switches modes automatically when entering matching sites; or lock onto a single mode globally.');
            setPlainRowI18n(document.getElementById('btnAddModeProfile'), '+ 新建自定义模式', '+ New Mode');
            setPlainRowI18n(document.getElementById('btnResetModeProfiles'), '恢复默认模式', 'Reset defaults');

            const profiles = ensureModeProfilesList();
            const curPref = String(config.active_mode || 'auto').toLowerCase();

            if (expandedModeIds === null) {
                expandedModeIds = new Set();
                const lockedMatch = profiles.find((p) => p && String(p.id).toLowerCase() === curPref);
                if (lockedMatch) {
                    expandedModeIds.add(lockedMatch.id);
                } else if (profiles[0] && profiles[0].id) {
                    expandedModeIds.add(profiles[0].id);
                }
            }

            stratEl.textContent = '';
            const stratItems = [
                { id: 'auto', icon: 'spark', label: zh ? '自动按网站切换 (推荐)' : 'Auto by Site' },
                { id: 'default', icon: '', label: zh ? '日常标准 (无特殊模式)' : 'Standard (No Mode)' }
            ];
            profiles.forEach((p) => {
                if (!p || !p.id) return;
                const nm = zh ? (p.name_zh || p.name_en) : (p.name_en || p.name_zh);
                stratItems.push({ id: p.id, icon: resolveModeIconName(p.icon, p.id), label: nm });
            });
            stratItems.forEach((it) => {
                const isAct = curPref === String(it.id).toLowerCase();
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = isAct ? 'preset-chip active' : 'preset-chip';
                if (it.icon) {
                    setBtnIconAndText(btn, it.icon, it.label);
                } else {
                    btn.textContent = it.label;
                }
                btn.onclick = () => {
                    config.active_mode = it.id;
                    if (it.id !== 'auto' && it.id !== 'default') {
                        expandedModeIds.add(it.id);
                    }
                    renderModeProfilesSection();
                    saveConfig((zh ? '模式切换：' : 'Active mode: ') + it.label);
                };
                stratEl.appendChild(btn);
            });

            listEl.textContent = '';
            const frag = document.createDocumentFragment();
            profiles.forEach((p, idx) => {
                const isOpen = expandedModeIds.has(p.id);
                const curIconKey = resolveModeIconName(p.icon, p.id);
                const displayName = String((zh ? (p.name_zh || p.name_en) : (p.name_en || p.name_zh)) || p.id);
                const enabledCount = MODE_FEATURE_DEFS.reduce((acc, [key]) => acc + (p[key] ? 1 : 0), 0);
                const domList = Array.isArray(p.auto_domains) ? p.auto_domains : (p.auto_domains = []);

                const card = document.createElement('div');
                card.className = isOpen ? 'mode-card is-open' : 'mode-card';

                const headRow = document.createElement('div');
                headRow.className = 'mode-card-head';
                headRow.onclick = () => {
                    if (expandedModeIds.has(p.id)) expandedModeIds.delete(p.id);
                    else expandedModeIds.add(p.id);
                    renderModeProfilesSection();
                };

                const leftWrap = document.createElement('div');
                leftWrap.className = 'mode-card-left';

                const iconBadge = document.createElement('button');
                iconBadge.type = 'button';
                iconBadge.className = 'action-btn compact';
                iconBadge.style.cssText = 'width: 32px; height: 30px; padding: 0; flex-shrink: 0;';
                iconBadge.appendChild(createIcon(curIconKey));
                iconBadge.title = zh ? '点击切换模式图标' : 'Click to cycle mode icon';
                iconBadge.onclick = (ev) => {
                    ev.stopPropagation();
                    const iIdx = MODE_ICON_CYCLE.indexOf(curIconKey);
                    p.icon = MODE_ICON_CYCLE[(iIdx + 1) % MODE_ICON_CYCLE.length];
                    renderModeProfilesSection();
                    saveConfig(zh ? '已更新模式图标' : 'Updated mode icon');
                };

                const titleCol = document.createElement('div');
                titleCol.className = 'mode-card-title-col';

                const nameRow = document.createElement('div');
                nameRow.className = 'mode-card-name-row';
                const nameSpan = document.createElement('span');
                nameSpan.className = 'mode-card-name';
                nameSpan.textContent = displayName;
                const idTag = document.createElement('span');
                idTag.className = 'field-tag';
                idTag.textContent = p.id;
                nameRow.appendChild(nameSpan);
                nameRow.appendChild(idTag);

                const summaryParts = [
                    zh ? `已开启 ${enabledCount} 项功能` : `${enabledCount} features active`,
                    zh ? `${domList.length} 个自动触发网站` : `${domList.length} trigger sites`,
                ];
                if (p.layout) {
                    const lmMap = {
                        deck: zh ? '双层布局' : 'Deck',
                        compact: zh ? '单行布局' : 'Compact',
                        vertical: zh ? '竖排布局' : 'Vertical',
                    };
                    if (lmMap[p.layout]) summaryParts.push(lmMap[p.layout]);
                }
                const summaryEl = document.createElement('div');
                summaryEl.className = 'mode-card-summary';
                summaryEl.textContent = summaryParts.join(' · ');

                titleCol.appendChild(nameRow);
                titleCol.appendChild(summaryEl);
                leftWrap.appendChild(iconBadge);
                leftWrap.appendChild(titleCol);
                headRow.appendChild(leftWrap);

                const actionsWrap = document.createElement('div');
                actionsWrap.className = 'mode-card-actions';

                const toggleBtn = document.createElement('button');
                toggleBtn.type = 'button';
                toggleBtn.className = 'action-btn compact';
                toggleBtn.textContent = isOpen
                    ? (zh ? '收起' : 'Done')
                    : (zh ? '展开配置' : 'Customize');
                toggleBtn.onclick = (ev) => {
                    ev.stopPropagation();
                    if (expandedModeIds.has(p.id)) expandedModeIds.delete(p.id);
                    else expandedModeIds.add(p.id);
                    renderModeProfilesSection();
                };
                actionsWrap.appendChild(toggleBtn);

                if (profiles.length > 1) {
                    const delModeBtn = document.createElement('button');
                    delModeBtn.type = 'button';
                    delModeBtn.className = 'action-btn compact danger';
                    delModeBtn.textContent = zh ? '删除' : 'Remove';
                    delModeBtn.onclick = (ev) => {
                        ev.stopPropagation();
                        if (String(config.active_mode || '').toLowerCase() === String(p.id).toLowerCase()) {
                            config.active_mode = 'auto';
                        }
                        expandedModeIds.delete(p.id);
                        config.mode_profiles.splice(idx, 1);
                        renderModeProfilesSection();
                        saveConfig(zh ? '已删除场景模式' : 'Removed mode profile');
                    };
                    actionsWrap.appendChild(delModeBtn);
                }
                headRow.appendChild(actionsWrap);
                card.appendChild(headRow);

                if (isOpen) {
                    const body = document.createElement('div');
                    body.className = 'mode-card-body';

                    // 1. Mode name input
                    const nameSec = document.createElement('div');
                    nameSec.className = 'mode-sub-sec';
                    const nameLbl = document.createElement('label');
                    nameLbl.className = 'mode-sub-lbl';
                    nameLbl.textContent = zh ? '模式名称' : 'Mode name';
                    const nameEditRow = document.createElement('div');
                    nameEditRow.className = 'mode-name-edit-row';
                    const nameInp = document.createElement('input');
                    nameInp.type = 'text';
                    nameInp.className = 'text-input';
                    nameInp.style.cssText = 'max-width: 260px; font-weight: 500; background: var(--fnx-bg);';
                    nameInp.value = displayName;
                    nameInp.onchange = () => {
                        const v = nameInp.value.trim();
                        if (!v) return;
                        if (zh) p.name_zh = v;
                        else p.name_en = v;
                        renderModeProfilesSection();
                        saveConfig((zh ? '已重命名模式：' : 'Renamed mode: ') + v);
                    };
                    nameEditRow.appendChild(nameInp);
                    nameSec.appendChild(nameLbl);
                    nameSec.appendChild(nameEditRow);
                    body.appendChild(nameSec);

                    // 2. Feature toggle chips (clean wrapped pills with spacing)
                    const featBox = document.createElement('div');
                    featBox.className = 'mode-sub-sec';
                    const featLbl = document.createElement('div');
                    featLbl.className = 'mode-sub-lbl';
                    featLbl.textContent = zh ? '启用的功能（点击开关）' : 'Features active in this mode';
                    const featChips = document.createElement('div');
                    featChips.className = 'preset-chips';
                    MODE_FEATURE_DEFS.forEach(([key, iconKey, zhL, enL]) => {
                        const on = !!p[key];
                        const b = document.createElement('button');
                        b.type = 'button';
                        b.className = on ? 'preset-chip active' : 'preset-chip';
                        setBtnIconAndText(b, iconKey, zh ? zhL : enL);
                        b.onclick = () => {
                            p[key] = !on;
                            renderModeProfilesSection();
                            saveConfig(`${zh ? zhL : enL}: ${p[key] ? (zh ? '已开启' : 'ON') : (zh ? '已关闭' : 'OFF')}`);
                        };
                        featChips.appendChild(b);
                    });
                    featBox.appendChild(featLbl);
                    featBox.appendChild(featChips);
                    body.appendChild(featBox);

                    // 3. Contextual theme & topbar layout binding (clean 2-column grid)
                    const skinRow = document.createElement('div');
                    skinRow.className = 'mode-skin-grid';
                    const mkSelect = (labelZh, labelEn, options, cur, onPick) => {
                        const wrap = document.createElement('label');
                        wrap.className = 'field-box';
                        const sp = document.createElement('span');
                        sp.className = 'mode-sub-lbl';
                        sp.textContent = zh ? labelZh : labelEn;
                        const sel = document.createElement('select');
                        sel.className = 'select-input';
                        sel.style.background = 'var(--fnx-bg)';
                        options.forEach(([val, zhT, enT]) => {
                            const o = document.createElement('option');
                            o.value = val;
                            o.textContent = zh ? zhT : enT;
                            if (val === (cur || '')) o.selected = true;
                            sel.appendChild(o);
                        });
                        sel.onchange = () => onPick(sel.value);
                        wrap.appendChild(sp);
                        wrap.appendChild(sel);
                        return wrap;
                    };
                    const themeOpts = [['', '跟随全局', 'Follow global']];
                    themes.forEach((th) => {
                        if (!th || !th.id) return;
                        const baseName = th.name || th.id;
                        const labelZh = th.builtin ? baseName : `${baseName}（自定义）`;
                        const labelEn = th.builtin ? baseName : `${baseName} (Custom)`;
                        themeOpts.push([th.id, labelZh, labelEn]);
                    });
                    skinRow.appendChild(mkSelect('专属主题', 'Theme', themeOpts, p.theme, (v) => {
                        p.theme = v;
                        renderModeProfilesSection();
                        saveConfig(zh ? '已更新模式专属主题' : 'Updated mode theme');
                    }));
                    skinRow.appendChild(mkSelect('专属顶栏布局', 'Topbar layout', [
                        ['', '跟随全局', 'Follow global'],
                        ['deck', '双层', 'Deck'],
                        ['compact', '单行紧凑', 'Compact'],
                        ['vertical', '左侧竖排', 'Vertical']
                    ], p.layout, (v) => {
                        p.layout = v;
                        renderModeProfilesSection();
                        saveConfig(zh ? '已更新模式专属顶栏布局' : 'Updated mode layout');
                    }));
                    body.appendChild(skinRow);

                    // 4. Auto-trigger domains chips + clean inline add input
                    const domBox = document.createElement('div');
                    domBox.className = 'mode-sub-sec';
                    const domLbl = document.createElement('div');
                    domLbl.className = 'mode-sub-lbl';
                    domLbl.textContent = zh
                        ? '自动触发网站（点击标签移除，支持 localhost / *.github.com）'
                        : 'Auto-activate when visiting domains (click tag to remove)';
                    const domChips = document.createElement('div');
                    domChips.className = 'preset-chips';
                    if (domList.length === 0) {
                        const emptyDom = document.createElement('span');
                        emptyDom.className = 'set-hint';
                        emptyDom.textContent = zh ? '暂未配置触发网站' : 'No trigger domains configured';
                        domChips.appendChild(emptyDom);
                    } else {
                        domList.forEach((d, dIdx) => {
                            const dc = document.createElement('button');
                            dc.type = 'button';
                            dc.className = 'mode-domain-chip';
                            dc.textContent = `${d} ×`;
                            dc.title = zh ? '点击移除该网站匹配规则' : 'Click to remove domain';
                            dc.onclick = () => {
                                domList.splice(dIdx, 1);
                                renderModeProfilesSection();
                                saveConfig(zh ? `已移除自动触发域名：${d}` : `Removed ${d}`);
                            };
                            domChips.appendChild(dc);
                        });
                    }
                    const domAddRow = document.createElement('div');
                    domAddRow.className = 'mode-domain-add';
                    const domInp = document.createElement('input');
                    domInp.type = 'text';
                    domInp.className = 'text-input mono';
                    domInp.placeholder = zh ? '例如 localhost 或 *.bilibili.com' : 'e.g. localhost or *.github.com';
                    const domAddBtn = document.createElement('button');
                    domAddBtn.type = 'button';
                    domAddBtn.className = 'action-btn compact';
                    domAddBtn.textContent = zh ? '+ 添加网站' : '+ Add Site';
                    const addDomFn = () => {
                        const clean = domInp.value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
                        if (!clean) return;
                        if (!domList.includes(clean)) domList.push(clean);
                        domInp.value = '';
                        renderModeProfilesSection();
                        saveConfig((zh ? '已添加到模式触发域名：' : 'Added trigger domain: ') + clean);
                    };
                    domAddBtn.onclick = addDomFn;
                    domInp.onkeydown = (ev) => {
                        if (ev.key === 'Enter') {
                            ev.preventDefault();
                            addDomFn();
                        }
                    };
                    domAddRow.appendChild(domInp);
                    domAddRow.appendChild(domAddBtn);
                    domBox.appendChild(domLbl);
                    domBox.appendChild(domChips);
                    domBox.appendChild(domAddRow);
                    body.appendChild(domBox);

                    card.appendChild(body);
                }

                frag.appendChild(card);
            });
            listEl.appendChild(frag);
        }

        function setPlainRowI18n(el, zhText, enText) {
            setRichI18nText(el, zhText, enText, isZh());
        }

        function setRowPairI18n(ctrlId, lblZh, lblEn, hintZh, hintEn) {
            const el = document.getElementById(ctrlId);
            const row = el && el.closest('.set-row');
            if (!row) return;
            const zh = isZh();
            const lblEl = row.querySelector('.set-label > span:first-child') || row.querySelector('.set-label');
            setRichI18nText(lblEl, lblZh, lblEn, zh);
            if (hintZh) {
                setRichI18nText(row.querySelector('.set-hint'), hintZh, hintEn === undefined ? null : hintEn, zh);
            }
        }

        function applySettingsLocalization() {
            const zh = isZh();
            syncDocLangAndTitle(zh, '偏好设置 · Fynexo', 'Preferences · Fynexo');

            const brandTitle = document.querySelector('.brand-title');
            if (brandTitle) brandTitle.textContent = zh ? '偏好设置' : 'Preferences';

            const searchInp = document.getElementById('inputSettingsSearch');
            if (searchInp) {
                searchInp.placeholder = zh ? '搜索设置...' : 'Search settings...';
            }
            const isPowerTier = document.documentElement.dataset.settingsTier === 'power';
            const btnTierStd = document.getElementById('btnTierStandard');
            const btnTierPow = document.getElementById('btnTierPower');
            if (btnTierStd) btnTierStd.textContent = zh ? '简洁' : 'Standard';
            if (btnTierPow) btnTierPow.textContent = zh ? '极客' : 'Power';
            setPlainRowI18n(document.getElementById('bannerPowerAppTitle'), '想要更深度的外观自定义？', 'Want deeper visual customization?');
            setPlainRowI18n(document.getElementById('bannerPowerAppDesc'), '切换到极客模式可解锁自定义调色盘、字体、左侧竖排边栏、毛玻璃、主题包与 userChrome CSS。', 'Unlock custom color tokens, fonts, vertical sidebar, glass blur, theme packs, and userChrome CSS.');
            setPlainRowI18n(document.getElementById('btnUnlockPowerAppearance'), '切换到极客模式 →', 'Switch to Power mode →');
            setPlainRowI18n(document.getElementById('bannerPowerGenTitle'), '需要更丰富的极客控制？', 'Need power-user controls?');
            setPlainRowI18n(document.getElementById('bannerPowerGenDesc'), '解锁标签行为策略、UA 伪装、自定义鼠标手势、命令链、侧边栏 Web Panels 与开发者工具。', 'Unlock tab rules, User-Agent spoofing, custom mouse gestures, command chains, Web Panels, and DevTools.');
            setPlainRowI18n(document.getElementById('btnUnlockPowerGeneral'), '切换到极客模式 →', 'Switch to Power mode →');
            const footerEl = document.getElementById('sidebarFooterText');
            if (footerEl) {
                const bn = String((styles && styles.tokens && styles.tokens.brand_name) || '').trim() || 'Fynexo';
                footerEl.textContent = isPowerTier ? `${bn} Studio · v${appVersion}` : `${bn} · v${appVersion}`;
            }

            const navGroups = document.querySelectorAll('.nav-group-label');
            const zhGroups = ['界面与外观', '日常浏览', '隐私与拦截'];
            const enGroups = ['Interface', 'Browsing', 'Privacy & Shield'];
            navGroups.forEach((g, idx) => {
                if (zhGroups[idx]) g.textContent = zh ? zhGroups[idx] : enGroups[idx];
            });

            Object.keys(SECTION_I18N).forEach((secId) => {
                const info = SECTION_I18N[secId];
                const navBtn = document.querySelector(`.nav-link[data-sec="${secId}"] span:not(.nav-pill-count):not(.nav-search-badge)`);
                if (navBtn) {
                    if (secId === 'sec-search' && !isPowerTier) {
                        navBtn.textContent = zh ? '搜索引擎' : 'Search';
                    } else {
                        navBtn.textContent = zh ? info.navZh : info.navEn;
                    }
                }

                const secEl = document.getElementById(secId);
                if (!secEl) return;
                const titleEl = secEl.querySelector('.sec-title');
                if (titleEl) {
                    if (secId === 'sec-search' && !isPowerTier) {
                        titleEl.textContent = zh ? '搜索引擎' : 'Search';
                    } else {
                        titleEl.textContent = zh ? info.titleZh : info.titleEn;
                    }
                }

                const descEl = secEl.querySelector('.sec-desc');
                if (descEl) {
                    if (secId === 'sec-styles' && descEl.firstChild && descEl.firstChild.nodeType === 3) {
                        descEl.firstChild.textContent = zh ? info.prefixZh : info.prefixEn;
                    } else if (!isPowerTier && secId === 'sec-appearance') {
                        setRichI18nText(descEl, '挑选喜欢的界面主题，或设置跟随系统日夜自动切换。', 'Pick a theme palette or follow your system light and dark mode.', zh);
                    } else if (!isPowerTier && secId === 'sec-general') {
                        setRichI18nText(descEl, '管理界面语言、启动页、字体缩放、下载位置与网页翻译。', 'Manage language, startup page, zoom, downloads, and translation.', zh);
                    } else if (!isPowerTier && secId === 'sec-search') {
                        setRichI18nText(descEl, '选择或添加你常用的默认搜索引擎。', 'Choose or add your preferred default search engine.', zh);
                    } else if (info.descZh && info.descEn && descEl.id !== 'shortcutsHint') {
                        setRichI18nText(descEl, info.descZh, info.descEn, zh);
                    }
                }
            });

            const studioGroups = document.querySelectorAll('#pane-studio-visual .set-group-title');
            const zhStudioGroups = ['桌面顶栏与工具按钮', '标签栏与手机端底栏', '新标签起始页 (fynexo://newtab)'];
            const enStudioGroups = ['Desktop Topbar & Omnibox', 'Tabs & Mobile Dock', 'Start Page (fynexo://newtab)'];
            studioGroups.forEach((el, idx) => {
                if (zhStudioGroups[idx]) el.textContent = zh ? zhStudioGroups[idx] : enStudioGroups[idx];
            });
            setPlainRowI18n(document.getElementById('grpGenStartup'), '启动与显示', 'Startup & Display');
            setPlainRowI18n(document.getElementById('grpGenSystem'), '下载、翻译与系统集成', 'Downloads, Translation & System');

            Object.keys(VISUAL_ROW_I18N).forEach((ctrlId) => {
                const ctrlEl = document.getElementById(ctrlId);
                const row = ctrlEl && ctrlEl.closest('.set-row');
                if (!row) return;
                const [lblZh, lblEn, hintZh] = VISUAL_ROW_I18N[ctrlId];
                setRichI18nText(row.querySelector('.set-label'), lblZh, lblEn, zh);
                setRichI18nText(row.querySelector('.set-hint'), hintZh, null, zh);
            });

            [
                ['selInterfaceLang', '界面语言', 'Interface language', '实时切换浏览器全部菜单、起始页、偏好设置与提示文案（无需刷新页面）'],
                ['inputHomepage', '新标签起始页网址', 'New tab homepage', '打开新标签页时默认加载的页面地址'],
                ['uaModeGroup', '浏览器身份标识 (User-Agent)', 'User-Agent', '实时切换系统默认（日常推荐）、桌面 Chrome、手机或自定义 UA，并同步伪装 Client Hints 指纹'],
                ['btnZoomOut', '默认网页缩放比例', 'Default page zoom', '所有浏览标签页的基础缩放大小'],
                ['btnConfirmCloseToggle', '关闭窗口前弹出确认提示（防误触）', 'Confirm before closing window', '点击窗口关闭按钮或按 Alt+F4 时弹出小型确认框，避免误关浏览器窗口（可在弹窗内勾选不再提示）'],
                ['devtoolsModeGroup', '开发者工具打开方式 (F12)', 'Developer Tools open mode (F12)', '选择按 F12 或“检查元素”时，在当前窗口底部内嵌打开 DevDrawer，还是弹出原生 WebView2 独立新窗口'],
                ['btnAllowPageEvalToggle', '允许控制台 JS 执行与原生 DevTools', 'Allow Console JS Eval & Native DevTools', '开启后可在 DevDrawer 控制台执行交互式 JS 表达式，并在 Release 构建中打开 F12 原生开发者工具（默认关闭以防恶意脚本滥用）'],
                ['btnCustomColorsToggle', '自定义调色盘', 'Custom color palette', '可视化调节界面色彩 Token 并导出为独立主题 `.json` 文件'],
                ['btnAdblockToggle', '网络广告与追踪拦截盾', 'Network ad & tracker shield', '内置 65+ 常见广告与追踪器规则及自定义过滤'],
                ['btnAdblockStrictToggle', '白名单放行模式（默认拦截所有未知第三方广告/脚本）', 'Allowlist-first shield (block unknown 3rd-party ads/scripts)', '无需手动逐个拉黑广告域名：仅放行同站资源、已验证常用 CDN 与下方白名单站点，其余未知第三方脚本与追踪请求全部默认拦截'],
                ['btnPopupBlockerToggle', '智能拦截强制弹窗与点击劫持', 'Smart popup & popunder blocker', '拦截免费下载站常见的 window.open 弹窗、about:blank 空白跳转、透明点击蒙层与连续弹页，保留正常超链接与 OAuth 登录'],
                ['contentFilterModeGroup', '18+ 与赌博内容访问过滤', '18+ & Gambling Content Filter', '控制是否允许访问 18+ 与赌博网站：完全不挡 / 显示少数（默认，仅安全与已验证 18+，支持白名单）/ 完全禁用（仅安全网站）'],
                ['btnIncognitoToggle', '无痕隐私模式', 'Private / Incognito mode', '开启后暂停本地历史记录与标签会话写入'],
                ['btnClearHistory', '配置文件与缓存目录', 'Profile storage & cache', '包含 JSON 配置文件、浏览历史、Cookie 与 WebView 本地缓存'],
                ['btnPerfToggle', 'Zero-FX 界面渲染过滤', 'Zero-FX UI filter', '关闭 Fynexo 自身界面（顶栏/起始页/设置）的高耗模糊与阴影，保留外部网站原生毛玻璃与光影特效'],
                ['btnEfficiencyToggle', 'Edge 风格后台能效压缩', 'Edge-style Efficiency Mode', '自动将后台非当前标签降级为低内存水位（释放显存与位图缓存，切回页面无需重载）'],
                ['perfCacheModeGroup', '后台缓存标签上限', 'Background cached tab limit', '保留多少个近期打开的普通标签在后台秒切；超出后自动回收最久未用的标签'],
                ['selTabSleepMinutes', '闲置标签自动休眠', 'Put idle background tabs to sleep', '后台标签超过设定时间未操作后自动休眠彻底释放内存（点击标签页时自动唤醒加载）'],
                ['btnAutoTrimToggle', '闲置工作集自动整理', 'Auto working-set RAM trim', '最小化窗口或休眠标签后自动整理主机工作集内存'],
                ['btnReduceAnimToggle', '界面与网页动画效果', 'UI & page animations', '在右侧可选择动画质量档位，或开启开关减弱所有界面与网页过渡动画以降低合成开销'],
                ['btnHwAccelToggle', 'GPU 硬件加速', 'GPU hardware acceleration', '启用显卡光栅化与零拷贝合成以保证视频与滚动流畅（关闭可省独显/集显显存，需重启生效）'],
                ['btnPerfAdblockToggle', '网络广告与追踪拦截盾', 'Network Adblock Shield', '拦截臃肿广告脚本与追踪器；开启后反而能大幅加快加载并降低每标签 RAM'],
                ['btnPerfManageExt', '内建功能模块与扩展开销', 'Built-in opt-in modules & extensions', '当前启用的高耗扩展都会增加每页内存，未启用模块为 0 内存占用'],
                ['btnChromeExtEngineToggle', 'Chrome 原生扩展引擎 (WebView2)', 'Chrome native extension engine', '启用 Windows WebView2 Chrome/Edge 扩展支持；「极低」预设会在下次启动时关闭以节省基础开销'],
                ['btnPerfToggleWinMode', '窗口架构对内存的影响', 'Window architecture mode', '多窗口支持独立进程/无痕隔离（每个额外窗口约 +80~150 MB）；单窗口可控制在单一窗口内'],
                ['btnHttpsFirstToggle', 'HTTPS 优先安全连接 (HTTPS-First)', 'Always use HTTPS (HTTPS-First)', '访问外部 `http://` 网站时自动升级为加密 `https://`（本地开发域名仍保留 `http://`）'],
                ['inputDownloadsDir', '下载文件保存目录', 'Downloads folder', '自定义下载保存目录（留空则使用系统默认“下载”文件夹）'],
                ['btnAskDownloadToggle', '每次下载前询问保存位置', 'Ask where to save each file', '开始下载前弹出系统“另存为”窗口，自由选择目录和文件名'],
                ['selTranslateProvider', '网页一键翻译服务', 'Page translation service', '点击浏览器菜单“翻译此网页”时使用的翻译引擎'],
                ['btnSetDefaultBrowser', '设为系统默认浏览器与版本', 'Default browser & version', '以当前用户身份将 Fynexo 注册到 Windows 默认应用（无需管理员权限）'],
                ['windowModeGroup', '窗口架构模式', 'Window architecture', '多窗口（默认）支持 Ctrl+N 新开独立窗口及隔离无痕窗口；单窗口则全部收口在同一窗口内'],
                ['btnImportRules', '自定义与云端扩展规则 (`rules.json`)', 'Custom & downloaded extensions (`rules.json`)', '支持 CSS 与 ScriptForge (`// ==UserScript==` 与 `GM_*` API)，关闭状态 0 内存占用。']
            ].forEach(([id, lblZh, lblEn, hintZh]) => setRowPairI18n(id, lblZh, lblEn, hintZh));

            document.querySelectorAll('#windowModeGroup .seg-btn').forEach((b) => {
                if (b.dataset.wm === 'multi') b.textContent = zh ? '多窗口（默认）' : 'Multi-Window';
                else if (b.dataset.wm === 'single') b.textContent = zh ? '单窗口' : 'Single-Window';
            });
            document.querySelectorAll('#uaModeGroup .seg-btn').forEach((b) => {
                if (b.dataset.ua === 'default') b.textContent = zh ? '系统默认' : 'System';
                else if (b.dataset.ua === 'desktop') b.textContent = zh ? '桌面端' : 'Desktop';
                else if (b.dataset.ua === 'mobile') b.textContent = zh ? '手机端' : 'Mobile';
                else if (b.dataset.ua === 'custom') b.textContent = zh ? '自定义' : 'Custom';
            });

            // Appearance section buttons, Palette Studio & Themes
            setPlainRowI18n(document.getElementById('btnImportTheme'), '导入 .json', 'Import .json');
            setPlainRowI18n(document.getElementById('btnExportTheme'), '导出 .json', 'Export .json');
            setPlainRowI18n(document.getElementById('btnExportFullTheme'), '导出完整主题包', 'Export Full Pack');
            setPlainRowI18n(document.getElementById('btnOpenThemesDir'), '打开 themes/', 'Open themes/');
            setPlainRowI18n(document.getElementById('btnSaveAsTheme'), '保存配色 .json', 'Save theme .json');
            setPlainRowI18n(document.getElementById('btnSaveFullThemePack'), '保存完整主题包', 'Save Full Pack');
            const newThemeInp = document.getElementById('inputNewThemeName');
            if (newThemeInp) newThemeInp.placeholder = zh ? '主题名称（例如 Solarized）' : 'Theme name (e.g. Solarized)';
            const palStudioHead = document.querySelector('#paletteStudio .set-block-head');
            if (palStudioHead) {
                setRichI18nText(palStudioHead.querySelector('.set-label'), '可视化调色盘', 'Visual Color Designer', zh);
                setRichI18nText(palStudioHead.querySelector('.set-hint'), '实时拾取色板并导出为独立 `themes/*.json` 主题文件。', 'Pick swatches live — export as standalone `themes/*.json`.', zh);
            }
            const themeBlockHead = document.querySelector('#sec-appearance > .set-block .set-block-head');
            if (themeBlockHead) {
                setRichI18nText(themeBlockHead.querySelector('.set-label'), '主题皮肤', 'Themes', zh);
            }

            // General homepage preset chips
            document.querySelectorAll('#sec-general [data-hp="fynexo://newtab"]').forEach((chip) => {
                chip.textContent = zh ? '起始页' : 'Start page';
            });

            // Performance section headers & actions
            setPlainRowI18n(document.getElementById('btnPerfRefreshRam'), '刷新实时 RAM', 'Refresh RAM');
            setPlainRowI18n(document.getElementById('btnPerfFlushRam'), '释放闲置内存', 'Flush idle RAM');
            setPlainRowI18n(document.getElementById('lblPerfEstKicker'), '当前配置预估多进程内存', 'Estimated Typical RAM Footprint');
            setPlainRowI18n(document.getElementById('lblPerfLiveKicker'), '实时多进程内存监视', 'Live Multi-Process Memory');
            setPlainRowI18n(document.getElementById('lblPerfPresets'), '性能与功耗预设档位', 'Performance Quality Preset');
            setPlainRowI18n(document.getElementById('hintPerfPresets'), '像游戏画质预设一样 1 键切换，无需理解底层参数', '1-click tuning for beginners — like game graphics presets');
            setPlainRowI18n(document.getElementById('grpPerfMem'), '内存控制与休眠策略', 'Memory & Sleeping Tabs');
            setPlainRowI18n(document.getElementById('grpPerfGpu'), '渲染过滤与硬件加速', 'Rendering & Hardware');
            setPlainRowI18n(document.getElementById('grpPerfModules'), '各模块对内存的影响', 'Features Affecting Memory');

            // Search & !Bangs
            const searchBlocks = document.querySelectorAll('#sec-search .set-block');
            if (searchBlocks[0]) {
                setRichI18nText(searchBlocks[0].querySelector('.set-label'), '搜索引擎列表', 'Search engines', zh);
                setRichI18nText(searchBlocks[0].querySelector('.set-hint'), '点击任意一行设为默认搜索引擎，模板支持 `{query}` 占位符。', 'Click any row to make it default. Templates use `{query}`.', zh);
            }
            if (searchBlocks[1]) {
                setRichI18nText(searchBlocks[1].querySelector('.set-label'), '!Bang 快捷搜索指令', '!Bang triggers', zh);
                setRichI18nText(searchBlocks[1].querySelector('.set-hint'), '在地址栏或起始页输入如 `!gh wry`、`!yt music` 直接跳转对应站内搜索。', 'Type e.g. `!gh wry` or `!yt music` in the address bar or start page.', zh);
            }
            const engNameInp = document.getElementById('inputEngName');
            if (engNameInp) engNameInp.placeholder = zh ? '名称（如 Kagi）' : 'Name (e.g. Kagi)';
            setPlainRowI18n(document.getElementById('btnAddEngine'), '+ 添加', '+ Add');
            const bangNameInp = document.getElementById('inputBangName');
            if (bangNameInp) bangNameInp.placeholder = zh ? '名称' : 'Name';
            setPlainRowI18n(document.getElementById('btnAddBang'), '+ 添加', '+ Add');

            // Shortcuts add row
            const scTitleInp = document.getElementById('inputScTitle');
            if (scTitleInp) scTitleInp.placeholder = zh ? '名称（如 Hacker News）' : 'Name (e.g. Hacker News)';
            setPlainRowI18n(document.getElementById('btnAddShortcut'), '+ 添加快捷网站', '+ Add shortcut');

            // Adblock shield
            setPlainRowI18n(document.getElementById('btnImportAdblock'), '导入 .json', 'Import .json');
            setPlainRowI18n(document.getElementById('btnExportAdblock'), '导出 .json', 'Export .json');
            setPlainRowI18n(document.getElementById('btnAddBlockDomain'), '+ 屏蔽', '+ Block');
            setPlainRowI18n(document.getElementById('btnAddWhiteDomain'), '+ 放行', '+ Allow');

            // Privacy & Data
            setPlainRowI18n(document.getElementById('btnImportBundle'), '导入全量备份 .json', 'Import setup .json');
            setPlainRowI18n(document.getElementById('btnExportBundle'), '导出全量备份 .json', 'Export setup .json');
            setPlainRowI18n(document.getElementById('btnClearSiteData'), '清空缓存与 Cookie', 'Clear cache & cookies');
            setPlainRowI18n(document.getElementById('btnOpenDataDir'), '打开配置目录', 'Profile folder');
            setPlainRowI18n(document.getElementById('btnOpenDownloadsDir'), '下载文件夹', 'Downloads');

            // Extensions sub-tabs, custom editor & cloud store
            const extTabLabels = {
                'pane-ext-builtin': ['内建模块', 'Built-in'],
                'pane-ext-chrome': ['Chrome 扩展', 'Chrome Extensions'],
                'pane-ext-custom': ['自定义与已安装', 'Installed'],
                'pane-ext-cloud': ['云端扩展商店', 'Cloud Store']
            };
            document.querySelectorAll('#extSubTabs .seg-btn').forEach((btn) => {
                const pair = extTabLabels[btn.dataset.subpane];
                if (pair) btn.textContent = zh ? pair[0] : pair[1];
            });
            setPlainRowI18n(document.getElementById('btnImportRules'), '导入 .json', 'Import .json');
            setPlainRowI18n(document.getElementById('btnExportRules'), '导出 .json', 'Export .json');
            setPlainRowI18n(document.getElementById('btnResetRules'), '恢复默认', 'Reset');
            setPlainRowI18n(document.getElementById('lblRuleNoCode'), '零代码积木工坊（点击一键填入）', 'No-code building blocks (click to add)');
            setPlainRowI18n(document.getElementById('tagRuleNoCode'), '零代码', 'Zero-code');
            setPlainRowI18n(document.getElementById('lblPubNoCode'), '零代码积木工坊（点击一键填入）', 'No-code building blocks (click to add)');
            setPlainRowI18n(document.getElementById('tagPubNoCode'), '零代码', 'Zero-code');
            setPlainRowI18n(document.getElementById('lblRuleCss'), '自定义页面样式 (CSS)', 'Custom CSS');
            setPlainRowI18n(document.getElementById('lblRuleJs'), '用户脚本 / JS（ScriptForge）', 'Userscript / Custom JS (ScriptForge)');
            setPlainRowI18n(document.getElementById('btnSaveRule'), '保存扩展', 'Save extension');
            setPlainRowI18n(document.getElementById('btnInsertUserscriptTpl'), '插入 GM_* 油猴模板', 'Insert GM_* template');
            setPlainRowI18n(document.getElementById('btnCancelRule'), '取消', 'Cancel');
            setPlainRowI18n(document.getElementById('btnNewRule'), '+ 新建扩展', '+ Add Extension');
            setPlainRowI18n(document.getElementById('btnImportUserscript'), '+ 导入 .user.js', '+ Import .user.js');
            const ruleNameLbl = document.querySelector('#ruleEditorPanel label[for="ruleNameInput"] > span');
            if (ruleNameLbl) ruleNameLbl.textContent = zh ? '扩展名称' : 'Extension name';
            const ruleNameInp = document.getElementById('ruleNameInput');
            if (ruleNameInp) ruleNameInp.placeholder = zh ? '干净阅读去干扰' : 'Clean Distractions';
            const ruleDomLbl = document.querySelector('#ruleEditorPanel label[for="ruleDomainInput"] > span:first-child');
            if (ruleDomLbl) ruleDomLbl.textContent = zh ? '匹配域名' : 'Domain pattern';
            const ruleDomTag = document.querySelector('#ruleEditorPanel label[for="ruleDomainInput"] .field-tag');
            if (ruleDomTag) ruleDomTag.textContent = zh ? '* 或 example.com' : '* or example.com';

            // Cloud Store controls
            const cloudSearchInp = document.getElementById('inputCloudSearch');
            if (cloudSearchInp) cloudSearchInp.placeholder = zh ? '搜索云端扩展…' : 'Search cloud extensions...';
            setPlainRowI18n(document.getElementById('btnCloudUpload'), '+ 上传扩展', '+ Upload Extension');
            setPlainRowI18n(document.getElementById('btnToggleCloudCfg'), 'API 配置', 'API Config');
            setPlainRowI18n(document.getElementById('btnRefreshCloud'), '刷新', 'Refresh');
            setPlainRowI18n(document.getElementById('btnSaveCloudCfg'), '保存并连接', 'Save & Connect');
            setPlainRowI18n(document.getElementById('btnSubmitPublish'), '提交审核', 'Submit for verification');
            setPlainRowI18n(document.getElementById('btnCancelPublish'), '取消', 'Cancel');
            setPlainRowI18n(document.getElementById('btnInspClose'), '关闭', 'Close');
            const pubLabels = [
                ['label[for="pubExtName"] > span:first-child', '扩展名称', 'Extension name'],
                ['label[for="pubExtDomain"] > span:first-child', '匹配域名', 'Domain pattern'],
                ['label[for="pubExtAuthor"] > span:first-child', '作者昵称', 'Author'],
                ['label[for="pubExtCategory"] > span:first-child', '分类', 'Category'],
                ['label[for="pubExtDesc"] > span:first-child', '扩展简介', 'Description'],
                ['label[for="pubExtCss"] > span:first-child', '自定义 CSS', 'Custom CSS'],
                ['label[for="pubExtJs"] > span:first-child', '自定义 JS', 'Custom JS'],
                ['label[for="inspExtCss"] > span:first-child', 'CSS 源码（只读）', 'CSS Source (read-only)'],
                ['label[for="inspExtJs"] > span:first-child', 'JS 源码（只读）', 'JS Source (read-only)']
            ];
            pubLabels.forEach(([sel, zTxt, eTxt]) => {
                const el = document.querySelector(`#pane-ext-cloud ${sel}`);
                if (el) el.textContent = zh ? zTxt : eTxt;
            });
            refreshCloudCategorySelect();

            // Component Studio sub-tabs, select options, switches, presets & JSON toolbar
            document.querySelectorAll('#studioSubTabs .seg-btn').forEach((btn) => {
                if (btn.dataset.subpane === 'pane-studio-visual') btn.textContent = zh ? '可视化调整' : 'Visual controls';
                else if (btn.dataset.subpane === 'pane-studio-json') btn.textContent = 'styles.json';
            });
            const uiPresetLabels = {
                compact: ['极简紧凑 (Compact)', 'Compact (1-row)'],
                deck: ['经典双栏 (Deck)', 'Deck (2-row)'],
                pill: ['大圆角胶囊 (Pill)', 'Pill Capsule'],
                vertical: ['左侧竖排边栏 (Sidebar)', 'Left Sidebar'],
                glass: ['亚克力毛玻璃 (Glass)', 'Frosted Glass']
            };
            document.querySelectorAll('[data-ui-preset]').forEach((btn) => {
                const pair = uiPresetLabels[btn.dataset.uiPreset];
                if (pair) btn.textContent = zh ? pair[0] : pair[1];
            });
            setRowPairI18n(
                'qsTopbarLayout',
                '顶栏 / 侧边栏布局方式',
                'Header layout & shortcuts bar',
                '`topbar.layout` · `topbar.bookmarks_bar`',
                '`topbar.layout` · `topbar.bookmarks_bar`'
            );
            const firstPresetRow = document.querySelector('#pane-studio-visual .set-row');
            if (firstPresetRow) {
                setRichI18nText(firstPresetRow.querySelector('.set-label'), '一键界面风格预设', 'One-click UI layout preset', zh);
                setRichI18nText(firstPresetRow.querySelector('.set-hint'), '不懂像素参数也没关系，点一下即可套用整套顶栏比例与圆角风格。', 'Apply complete chrome proportions and corner radii in one click.', zh);
            }
            applySelectOptionsI18n('qsTopbarLayout', { deck: '双层顶栏 (2行)', compact: '单行紧凑', vertical: '左侧竖排边栏' }, { deck: 'Layered deck (2-row)', compact: 'Compact (1-row)', vertical: 'Vertical sidebar (left)' }, zh);
            applySelectOptionsI18n('qsBookmarksBar', { always: '始终显示', newtab: '仅起始页显示', hidden: '隐藏' }, { always: 'Always show', newtab: 'Start page only', hidden: 'Hidden' }, zh);
            applySelectOptionsI18n('qsAddrMode', { inline: '顶部直输', modal: '居中弹窗' }, { inline: 'Inline input', modal: 'Modal' }, zh);
            applySelectOptionsI18n('qsAddrPos', { center: '居中', right: '靠右', left: '靠左' }, { center: 'Center', right: 'Right', left: 'Left' }, zh);
            applySelectOptionsI18n('qsMobilePos', { bottom: '底部', top: '顶部' }, { bottom: 'Bottom', top: 'Top' }, zh);
            applySelectOptionsI18n('qsNtCols', { '0': '自动 (6 列)', '2': '2 列', '3': '3 列', '4': '4 列', '5': '5 列', '6': '6 列' }, { '0': 'Auto (6 cols)', '2': '2 columns', '3': '3 columns', '4': '4 columns', '5': '5 columns', '6': '6 columns' }, zh);

            const switchLabelMap = [
                ['#qsBtnCopyToggle', '复制', 'Copy'],
                ['#qsBtnStarToggle', '收藏', 'Star'],
                ['#qsBtnShieldToggle', '拦截盾', 'Shield'],
                ['#qsBtnDlToggle', '下载', 'Downloads'],
                ['#qsTabDotToggle', '网站标', 'Badge'],
                ['#qsFullWidthToggle', '宽屏', 'Wide'],
                ['#qsNtClockToggle', '大时钟', 'Clock'],
                ['#qsNt24hToggle', '24小时制', '24h'],
                ['#qsNtScToggle', '常用网站', 'Shortcuts'],
                ['#qsNtHistToggle', '历史记录', 'History']
            ];
            switchLabelMap.forEach(([idSel, zTxt, eTxt]) => {
                const btn = document.querySelector(idSel);
                const sp = btn && btn.previousElementSibling;
                if (sp && sp.classList.contains('switch-status')) sp.textContent = zh ? zTxt : eTxt;
            });

            setPlainRowI18n(document.getElementById('btnNtWallpaperUpload'), '上传图片', 'Upload');
            setPlainRowI18n(document.getElementById('btnNtWallpaperClear'), '清除', 'Clear');
            const wpLabels = [
                ['', '默认无壁纸', 'None'],
                ['linear-gradient(135deg, #0f172a 0%, #1e1b4b 45%, #311042 100%)', '深空极光', 'Aurora Dark'],
                ['linear-gradient(135deg, #082f49 0%, #0f172a 55%, #022c22 100%)', '静谧深海', 'Abyssal Ocean'],
                ['linear-gradient(135deg, #2e1065 0%, #4c1d95 45%, #831843 100%)', '暮光紫霞', 'Twilight Dusk'],
                ['linear-gradient(135deg, #052e16 0%, #14532d 50%, #0f172a 100%)', '森系暗绿', 'Deep Forest'],
                ['linear-gradient(135deg, #431407 0%, #7c2d12 48%, #3b0764 100%)', '暖阳落日', 'Warm Sunset']
            ];
            document.querySelectorAll('[data-wp]').forEach((btn, i) => {
                const pair = wpLabels[i];
                if (pair) btn.textContent = zh ? pair[1] : pair[2];
            });
            setPlainRowI18n(document.getElementById('btnReloadJson'), '重新加载', 'Reload');
            setPlainRowI18n(document.getElementById('btnResetJson'), '重置默认', 'Reset');
            setPlainRowI18n(document.getElementById('btnSaveJson'), '应用并保存', 'Apply & save');
            const jsonAutoHint = document.querySelector('#jsonStatus > span:last-child');
            if (jsonAutoHint) jsonAutoHint.textContent = zh ? '窗口聚焦时自动刷新同步' : 'Auto-reloads on window focus';

            // Keybinds header buttons
            setPlainRowI18n(document.getElementById('btnImportKeybinds'), '导入 .json', 'Import .json');
            setPlainRowI18n(document.getElementById('btnExportKeybinds'), '导出 .json', 'Export .json');
            setPlainRowI18n(document.getElementById('btnResetKeybinds'), '恢复默认', 'Reset defaults');

            document.querySelectorAll('#ruleNoCodeBar [data-nocode], #pubNoCodeBar [data-pub-nocode]').forEach((chip) => {
                const key = chip.dataset.nocode || chip.dataset.pubNocode;
                const b = key && NO_CODE_BLOCKS[key];
                if (b) setBtnIconAndText(chip, b.icon, zh ? b.chipZh : b.chipEn);
            });

            if (searchInp && searchInp.value && searchInp.value.trim() && typeof applySettingsSearchFilter === 'function') {
                applySettingsSearchFilter(searchInp.value);
            }
        }

        function setInputIfNotFocused(elOrId, val) {
            const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
            if (!el || document.activeElement === el) return;
            el.value = val;
        }

        function syncFormControls() {
            const zh = isZh();
            document.getElementById('themesDirLabel').textContent = themesDir;
            document.getElementById('stylesPathLabel').textContent = stylesPath;
            const pathDisplay = document.getElementById('stylesPathDisplay');
            if (pathDisplay) pathDisplay.textContent = stylesPath;
            document.getElementById('dataDirLabel').textContent = dataDir || stylesPath;
            setPlainRowI18n(document.getElementById('btnImportShortcuts'), '导入 (Chrome HTML / JSON)', 'Import HTML / JSON');
            setPlainRowI18n(document.getElementById('btnExportShortcuts'), '导出 .json', 'Export .json');
            setPlainRowI18n(document.getElementById('btnResetShortcuts'), '恢复默认', 'Reset defaults');
            document.getElementById('shortcutsHint').textContent = zh
                ? `已同步 ${bookmarks.length} 个常用网站卡片（支持直接导入 Chrome / Edge / Firefox 导出的书签 HTML 或 JSON）。`
                : `${bookmarks.length} saved shortcut${bookmarks.length === 1 ? '' : 's'} (supports importing Chrome / Edge / Firefox bookmarks.html or JSON).`;

            setInputIfNotFocused('inputHomepage', config.homepage || 'fynexo://newtab');
            const inpDlDir = document.getElementById('inputDownloadsDir');
            const btnBrowseDlDir = document.getElementById('btnBrowseDownloadsDir');
            const btnResetDlDir = document.getElementById('btnResetDownloadsDir');
            if (inpDlDir) {
                setInputIfNotFocused(inpDlDir, config.downloads_dir || '');
                inpDlDir.placeholder = zh ? '系统默认下载文件夹（Downloads）' : 'Default system Downloads folder';
            }
            if (btnBrowseDlDir) btnBrowseDlDir.textContent = zh ? '选择目录…' : 'Browse…';
            if (btnResetDlDir) btnResetDlDir.textContent = zh ? '恢复默认' : 'Default';
            setSwitchState('btnAskDownloadToggle', !!config.ask_download_location);
            setSwitchState('btnParallelDlToggle', config.parallel_downloads !== false);
            setPlainRowI18n(document.getElementById('lblParallelDl'), '多线程分片下载加速 (IDM 模式)', 'Multi-threaded download accelerator');
            setPlainRowI18n(
                document.getElementById('hintParallelDl'),
                '对支持 Range 断点的 2MB 以上大文件自动拆分多线程并行拉取，同时开启 Chromium 并行下载；不支持分片的链接自动无感回落原生下载。',
                'Splits 2MB+ HTTP(S) files into parallel Range segments (IDM-style) plus enables Chromium ParallelDownloading.'
            );
            const selDlThreads = document.getElementById('selDownloadThreads');
            if (selDlThreads) {
                const opts = selDlThreads.options;
                [4, 8, 12, 16].forEach((n, idx) => {
                    if (opts[idx]) opts[idx].textContent = zh ? `${n} 线程` : `${n} threads`;
                });
                const curTh = Number(config.download_threads) || 8;
                selDlThreads.value = String([4, 8, 12, 16].includes(curTh) ? curTh : 8);
                selDlThreads.disabled = config.parallel_downloads === false;
            }
            const selTrans = document.getElementById('selTranslateProvider');
            if (selTrans) {
                const trLabels = zh
                    ? ['Google 翻译', '微软必应翻译 (Bing)', '有道翻译']
                    : ['Google Translate', 'Bing Translator', 'Youdao Translate'];
                for (let i = 0; i < trLabels.length && i < selTrans.options.length; i++) {
                    selTrans.options[i].textContent = trLabels[i];
                }
                selTrans.value = ['google', 'bing', 'youdao'].includes(String(config.translate_provider || '').toLowerCase())
                    ? String(config.translate_provider).toLowerCase()
                    : 'google';
            }
            setPlainRowI18n(document.getElementById('lblVertAutoExpand'), '悬停展开', 'Hover Rail');
            setPlainRowI18n(document.getElementById('lblTopbarAutoHide'), '自动隐藏', 'Auto-Hide');
            const qsDockPosEl = document.getElementById('qsDockPos');
            if (qsDockPosEl && qsDockPosEl.options.length >= 2) {
                qsDockPosEl.options[0].textContent = zh ? '顶栏居顶' : 'Dock Top';
                qsDockPosEl.options[1].textContent = zh ? '顶栏居底' : 'Dock Bottom';
            }
            const qsVertSideEl = document.getElementById('qsVertSide');
            if (qsVertSideEl && qsVertSideEl.options.length >= 2) {
                qsVertSideEl.options[0].textContent = zh ? '侧栏居左' : 'Sidebar Left';
                qsVertSideEl.options[1].textContent = zh ? '侧栏居右' : 'Sidebar Right';
            }
            const verBadge = document.getElementById('appVersionBadge');
            if (verBadge) verBadge.textContent = 'v' + appVersion;
            const btnCheckUpd = document.getElementById('btnCheckAppUpdate');
            if (btnCheckUpd && !btnCheckUpd.disabled) {
                btnCheckUpd.textContent = zh ? '检查更新' : 'Check updates';
            }
            const btnReopenOb = document.getElementById('btnReopenOnboarding');
            if (btnReopenOb) {
                btnReopenOb.textContent = zh ? '欢迎向导' : 'Welcome guide';
            }
            const btnDefBrowser = document.getElementById('btnSetDefaultBrowser');
            if (btnDefBrowser) btnDefBrowser.textContent = zh ? '设为默认浏览器' : 'Set as Default Browser';

            const curLang = isZh() ? 'zh' : 'en';
            const selInterfaceLang = document.getElementById('selInterfaceLang');
            if (selInterfaceLang) selInterfaceLang.value = curLang;

            const uaMode = (config.user_agent_mode || 'default').toLowerCase();
            document.querySelectorAll('#uaModeGroup .seg-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.ua === uaMode);
            });
            const customUaInp = document.getElementById('inputCustomUa');
            customUaInp.style.display = uaMode === 'custom' ? 'block' : 'none';
            setInputIfNotFocused(customUaInp, config.custom_user_agent || '');
            const uaWarn = document.getElementById('uaModeWarn');
            if (uaWarn) {
                if (uaMode === 'default') {
                    uaWarn.style.display = 'none';
                } else {
                    uaWarn.style.display = 'block';
                    uaWarn.textContent = uaMode === 'mobile'
                        ? (zh
                            ? '手机端 UA 已开启（已通过 CDP 同步 Android Client Hints）：适合移动端排版预览，部分强风控 OAuth 登录（如 X / Google）建议用完后切回「系统默认」。'
                            : 'Mobile UA active (Android Client Hints synced via CDP): ideal for mobile layout testing. Switch back to System for strict OAuth logins such as X or Google.')
                        : (zh
                            ? '当前正在使用非默认 User-Agent（已同步 Client Hints）。如遇部分网站登录或风控异常，可随时点击顶栏 UA 徽标一键恢复「系统默认」。'
                            : 'Custom User-Agent active (Client Hints synced). Click the topbar UA badge anytime to restore System default if a site login rejects it.');
                }
            }

            const zoomPct = Math.round((Number(config.default_zoom) || 1) * 100);
            document.getElementById('btnZoomReset').textContent = `${zoomPct}%`;
            if (typeof syncPageTypographyControls === 'function') syncPageTypographyControls();

            const curWMode = (config.window_mode || 'multi').toLowerCase() === 'single' ? 'single' : 'multi';
            document.querySelectorAll('#windowModeGroup .seg-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.wm === curWMode);
            });

            setSwitchState('btnIncognitoToggle', !!config.incognito);
            setSwitchState('btnBiometricLockToggle', !!config.biometric_lock);
            setPlainRowI18n(
                document.getElementById('lblBiometricLock'),
                '生物识别锁（保护密码库与无痕标签）',
                'Biometric lock for Password Vault & InPrivate tabs'
            );
            setPlainRowI18n(
                document.getElementById('hintBiometricLock'),
                '开启后，在 Android 端查看/复制/导出密码库记录或切换到无痕标签前需验证指纹、面容或设备锁屏密码。',
                'Require fingerprint, face, or device PIN verification on Android before viewing/copying/exporting passwords or opening InPrivate tabs.'
            );
            setSwitchState('btnHttpsFirstToggle', config.https_first !== false);
            setSwitchState('btnCleanUrlsToggle', config.clean_urls !== false);
            setSwitchState('btnFilterNsfwHistoryToggle', config.filter_nsfw_history !== false);
            setSwitchState('btnFilterNsfwSessionToggle', config.filter_nsfw_session !== false);
            setSwitchState('btnSelectionPopupToggle', config.selection_popup !== false);
            setSwitchState('btnPwAutosaveToggle', config.password_autosave !== false);
            setSwitchState('btnGenAutofillToggle', config.general_autofill !== false);
            setPlainRowI18n(document.getElementById('lblSelectionPopup'), '网页划词快捷浮窗（翻译 / 搜索 / 换算 / 复制）', 'Selection floating toolbar (Translate / Search / Convert / Copy)');
            setPlainRowI18n(document.getElementById('hintSelectionPopup'), '在外部网页选中任意文本（含单个汉字）时弹出浮窗，支持多语种翻译、引擎快切、本地离线换算与划词右键菜单。', 'Show an instant Translate / Search / Offline Converter / Copy floating bar and right-click menu when selecting text.');
            setPlainRowI18n(document.getElementById('lblCleanUrls'), '净化链接追踪参数与跳过外链中转页', 'Strip tracking parameters & skip redirect pages');
            setPlainRowI18n(document.getElementById('hintCleanUrls'), '自动移除 utm_*、fbclid、spm_id_from、si 等追踪参数，并直接跳过知乎/CSDN/掘金/QQ/Google 外链确认页。', 'Automatically removes utm_*, fbclid, spm_id_from, si, etc. and unwraps Zhihu/CSDN/Juejin/QQ/Google outbound redirect pages.');
            setPlainRowI18n(document.getElementById('lblFilterNsfwHistory'), '自动过滤 18+ 网页不进历史与最近关闭', 'Auto-filter 18+ pages from history & recently closed');
            setPlainRowI18n(document.getElementById('hintFilterNsfwHistory'), '全本地离线三层识别（RTA 国际成人网页标签 + 成人域名库 + 自定义私密域名），命中后自动屏蔽历史记录、起始页最近访问、地址栏补全、Ctrl+Shift+T 与云同步。', 'Offline 3-layer detection (RTA meta tags, adult domains/TLDs, custom private domains) keeps sensitive visits out of History, Start Page Recent, Omnibox, Ctrl+Shift+T, and Cloud Sync.');
            setPlainRowI18n(document.getElementById('lblFilterNsfwSession'), '重启时不自动恢复敏感标签页', 'Do not restore sensitive tabs on restart');
            setPlainRowI18n(document.getElementById('hintFilterNsfwSession'), '将命中 18+ 过滤或自定义私密域名的标签页排除在会话恢复与工作区快照之外。', 'Excludes filtered 18+ and custom private-domain tabs from session restore and workspace snapshots.');
            setPlainRowI18n(document.getElementById('lblPrivateDomains'), '自定义私密域名（永不记入历史）', 'Custom private domains (never saved to history)');
            setPlainRowI18n(document.getElementById('hintPrivateDomains'), '可添加任何不想留痕的域名（如私人论坛、医疗网站或额外 18+ 站点），不受上方开关影响始终生效。', 'Add any domain (private forums, medical sites, or extra 18+ domains) to keep completely out of browsing history.');
            const btnPurgeNsfw = document.getElementById('btnPurgeNsfwHistory');
            if (btnPurgeNsfw) btnPurgeNsfw.textContent = zh ? '立即清理现有历史中的匹配项' : 'Purge matching history';
            const btnAddPrivDom = document.getElementById('btnAddPrivateDomain');
            if (btnAddPrivDom) btnAddPrivDom.textContent = zh ? '添加域名' : 'Add domain';
            if (typeof renderPrivateDomainsList === 'function') renderPrivateDomainsList();
            setPlainRowI18n(document.getElementById('lblPwAutosave'), '自动记住登录密码', 'Offer to save passwords');
            setPlainRowI18n(document.getElementById('hintPwAutosave'), '开启 WebView2 原生密码保存与登录自动填充（无痕模式下始终自动禁用）。', 'Use WebView2 native password autosave when signing into websites (always disabled in Private mode).');
            setPlainRowI18n(document.getElementById('lblGenAutofill'), '表单与地址自动填充', 'Form & address autofill');
            setPlainRowI18n(document.getElementById('hintGenAutofill'), '自动填充常用邮箱、地址与网页表单信息。', 'Automatically fill saved emails, addresses, and web forms via WebView2 native autofill.');
            const btnOpenClearData = document.getElementById('btnOpenClearData');
            if (btnOpenClearData) btnOpenClearData.textContent = zh ? '按时间范围清理…' : 'Clear by range...';

            const perfOn = !!config.enforce_perf;
            setSwitchState('btnPerfToggle', perfOn);
            syncPerformanceSection();

            const adOn = config.adblock !== false;
            setSwitchState('btnAdblockToggle', adOn);
            const strictOn = config.adblock_strict_third_party !== false;
            setSwitchState('btnAdblockStrictToggle', strictOn);
            const popupOn = config.popup_blocker !== false;
            setSwitchState('btnPopupBlockerToggle', popupOn);
            document.getElementById('adblockHint').textContent = zh
                ? (adOn
                    ? (strictOn
                        ? `白名单优先模式已启用：默认拦截所有未知第三方广告脚本及 65+ 已知广告网（本次已拦截 ${blockedAds} 次）。`
                        : `标准模式已启用：自动拦截 65+ 常见广告/跟踪域名与订阅规则（本次已拦截 ${blockedAds} 次）。`)
                    : '网络级广告与追踪拦截目前已暂停。')
                : (adOn
                    ? (strictOn
                        ? `Allowlist-first active: blocks unknown 3rd-party ad/tracker scripts plus 65+ known networks (${blockedAds} blocked this session).`
                        : `Standard mode active: blocks 65+ known ad/telemetry networks plus filter lists (${blockedAds} blocked this session).`)
                    : 'Network ad & tracker interception is currently paused.');

            const cfMode = ['off', 'strict'].includes(String(config.content_filter_mode || 'moderate').toLowerCase())
                ? String(config.content_filter_mode).toLowerCase()
                : 'moderate';
            document.querySelectorAll('#contentFilterModeGroup .seg-btn').forEach((b) => {
                const k = b.dataset.cfm || 'moderate';
                b.classList.toggle('active', k === cfMode);
                if (k === 'off') b.textContent = zh ? '完全不挡' : 'Unrestricted';
                else if (k === 'strict') b.textContent = zh ? '完全禁用' : 'Safe Only';
                else b.textContent = zh ? '显示少数（默认）' : 'Verified Only';
            });
            const cfHint = document.getElementById('hintContentFilterMode');
            if (cfHint) {
                if (cfMode === 'off') {
                    cfHint.textContent = zh
                        ? '不拦截任何 18+ 或赌博网站访问（下方「站点黑名单」仍独立生效）。'
                        : 'Does not block 18+ or gambling websites (your Site Blacklist still applies).';
                } else if (cfMode === 'strict') {
                    cfHint.textContent = zh
                        ? '仅允许访问安全网站，彻底禁用所有 18+ 及赌博/博彩网站。'
                        : 'Safe websites only — blocks all 18+ and gambling websites.';
                } else {
                    cfHint.textContent = zh
                        ? '默认模式：拦截所有赌博网站与未验证的 18+ 网站；放行安全网站、已验证的主流 18+ 平台及下方「18+ 内容过滤白名单」。'
                        : 'Default: blocks gambling & unverified 18+ sites; allows safe sites, verified 18+ platforms, and your allowlist below.';
                }
            }
            if (typeof renderShieldPinUI === 'function') renderShieldPinUI();

            setSwitchState('btnConfirmCloseToggle', config.confirm_window_close !== false);
            const dtMode = String(config.devtools_mode || 'docked').toLowerCase() === 'window' ? 'window' : 'docked';
            document.querySelectorAll('#devtoolsModeGroup .seg-btn').forEach((b) => {
                const modeKey = b.dataset.dtm || 'docked';
                b.classList.toggle('active', modeKey === dtMode);
                b.textContent = modeKey === 'window'
                    ? (zh ? '独立新窗口' : 'New Window')
                    : (zh ? '当前窗口内嵌' : 'In-Window');
            });
            setSwitchState('btnAllowPageEvalToggle', !!config.allow_page_eval);

            document.getElementById('btnClearHistory').textContent = historyCount > 0
                ? (zh ? `清空历史记录 (${historyCount})` : `Clear history (${historyCount})`)
                : (zh ? '清空历史记录' : 'Clear history');

            if (typeof syncCloudSyncControls === 'function') syncCloudSyncControls();
            if (typeof syncProxyControls === 'function') syncProxyControls();

            const tb = styles.topbar || {};
            setSwitchState('qsDeskTopToggle', tb.visible_on_desktop !== false);
            const tbLayout = (tb.layout || 'deck').toLowerCase();
            document.getElementById('qsTopbarLayout').value =
                (tbLayout === 'compact' || tbLayout === 'vertical') ? tbLayout : 'deck';
            document.getElementById('qsBookmarksBar').value = ['always', 'newtab', 'hidden'].includes((tb.bookmarks_bar || '').toLowerCase()) ? tb.bookmarks_bar.toLowerCase() : 'always';
            setInputIfNotFocused('qsTopbarHeight', tb.height || '40px');
            setInputIfNotFocused('qsTitlebarHeight', tb.titlebar_height || '42px');
            setInputIfNotFocused('qsVertWidth', tb.vertical_width || '216px');
            setSwitchState('qsBtnCopyToggle', tb.show_copy_btn !== false);
            setSwitchState('qsBtnStarToggle', tb.show_star_btn !== false);
            setSwitchState('qsBtnShieldToggle', tb.show_shield_btn !== false);

            // Sync Global UI Design Tokens & Full CSS Studio
            const tk = (styles && styles.tokens) || {};
            const uiSansPreset = document.getElementById('qsUiFontSansPreset');
            const uiSansInp = document.getElementById('qsUiFontSans');
            const uiMonoInp = document.getElementById('qsUiFontMono');
            const curSans = String(tk.font_sans || '').trim();
            if (uiSansPreset) {
                const matchOpt = Array.from(uiSansPreset.options).find((o) => o.value === curSans);
                uiSansPreset.value = matchOpt ? curSans : (curSans ? '__custom__' : '');
            }
            if (uiSansInp) setInputIfNotFocused('qsUiFontSans', curSans);
            if (uiMonoInp) setInputIfNotFocused('qsUiFontMono', String(tk.font_mono || '').trim());

            const rVal = Number.isFinite(Number(tk.radius_scale)) ? Math.max(0, Math.min(2, Number(tk.radius_scale))) : 1;
            const rSlider = document.getElementById('qsRadiusScale');
            const rLbl = document.getElementById('qsRadiusScaleVal');
            if (rSlider && document.activeElement !== rSlider) rSlider.value = String(rVal);
            if (rLbl) rLbl.textContent = rVal.toFixed(1) + 'x';

            const fVal = Number.isFinite(Number(tk.font_size_scale)) ? Math.max(0.85, Math.min(1.25, Number(tk.font_size_scale))) : 1;
            const fSlider = document.getElementById('qsFontScale');
            const fLbl = document.getElementById('qsFontScaleVal');
            if (fSlider && document.activeElement !== fSlider) fSlider.value = String(fVal);
            if (fLbl) fLbl.textContent = Math.round(fVal * 100) + '%';

            const gBlur = Number.isFinite(Number(tk.glass_blur)) ? Math.max(0, Math.min(28, Math.round(Number(tk.glass_blur)))) : 0;
            const gSlider = document.getElementById('qsGlassBlur');
            const gLbl = document.getElementById('qsGlassBlurVal');
            if (gSlider && document.activeElement !== gSlider) gSlider.value = String(gBlur);
            if (gLbl) gLbl.textContent = gBlur + 'px';

            const sOp = Number.isFinite(Number(tk.surface_opacity)) ? Math.max(55, Math.min(100, Math.round(Number(tk.surface_opacity)))) : 100;
            const sSlider = document.getElementById('qsSurfaceOpacity');
            const sLbl = document.getElementById('qsSurfaceOpacityVal');
            if (sSlider && document.activeElement !== sSlider) sSlider.value = String(sOp);
            if (sLbl) sLbl.textContent = sOp + '%';

            const curWctrl = String(tk.window_controls_style || 'windows').toLowerCase();
            document.querySelectorAll('#qsWinCtrlGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.wctrl === curWctrl);
            });
            const curWpos = String(tk.window_controls_position || 'right').toLowerCase();
            document.querySelectorAll('#qsWinCtrlPosGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.wpos === curWpos);
            });
            const curIconSt = String(tk.icon_style || 'regular').toLowerCase();
            document.querySelectorAll('#qsIconStyleGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.istyle === curIconSt);
            });
            const bdSel = document.getElementById('qsBackdropSel');
            if (bdSel) bdSel.value = ['mica', 'acrylic', 'tabbed'].includes(String(tk.window_backdrop || '').toLowerCase()) ? String(tk.window_backdrop).toLowerCase() : 'none';
            setInputIfNotFocused('qsBrandName', String(tk.brand_name || ''));
            const sbSel = document.getElementById('qsScrollbarStyle');
            if (sbSel) sbSel.value = ['thin', 'hidden'].includes(String(tk.scrollbar_style || '').toLowerCase()) ? String(tk.scrollbar_style).toLowerCase() : 'default';
            const animSel = document.getElementById('qsAnimSpeed');
            const perfAnimSel = document.getElementById('selPerfAnimQuality');
            const aspd = config.reduce_animations ? 0 : (Number.isFinite(Number(tk.animation_speed)) ? Number(tk.animation_speed) : 1);
            const animVal = aspd === 0 ? '0' : aspd <= 0.6 ? '0.5' : aspd >= 1.3 ? '1.5' : '1';
            if (animSel) animSel.value = animVal;
            if (perfAnimSel) perfAnimSel.value = animVal;
            const rd = (styles && styles.reader) || {};
            const rdTh = document.getElementById('qsReaderTheme');
            if (rdTh) rdTh.value = ['paper', 'sepia', 'dark'].includes(String(rd.theme || '').toLowerCase()) ? String(rd.theme).toLowerCase() : 'auto';
            const rdFf = document.getElementById('qsReaderFont');
            if (rdFf) rdFf.value = ['serif', 'mono'].includes(String(rd.font_family || '').toLowerCase()) ? String(rd.font_family).toLowerCase() : 'sans';
            setInputIfNotFocused('qsReaderSize', String(rd.font_size || 18));
            setInputIfNotFocused('qsReaderLineHeight', String(rd.line_height || 1.75));
            setInputIfNotFocused('qsReaderWidth', String(rd.max_width || 720));

            // Sync Tab Behavior, Address Bar Display & Startup Mode
            const selStartup = document.getElementById('selStartupMode');
            const inpStartupUrls = document.getElementById('inpStartupUrls');
            const rawStartMode = String(config.startup_mode || '').toLowerCase();
            const curStartMode = (rawStartMode === 'newtab' || rawStartMode === 'urls')
                ? rawStartMode
                : (config.restore_session === false ? 'newtab' : 'restore');
            if (selStartup) selStartup.value = curStartMode;
            if (inpStartupUrls) {
                inpStartupUrls.style.display = curStartMode === 'urls' ? 'block' : 'none';
                if (document.activeElement !== inpStartupUrls) {
                    inpStartupUrls.value = (Array.isArray(config.startup_urls) ? config.startup_urls : []).join('\n');
                }
            }
            const selNtPos = document.getElementById('selNewTabPos');
            if (selNtPos) selNtPos.value = config.new_tab_position === 'after_active' ? 'after_active' : 'end';
            const selCloseFoc = document.getElementById('selCloseTabFocus');
            if (selCloseFoc) selCloseFoc.value = ['left', 'mru'].includes(String(config.close_tab_focus || '').toLowerCase()) ? String(config.close_tab_focus).toLowerCase() : 'right';
            const selDbl = document.getElementById('selTabDblClick');
            if (selDbl) selDbl.value = ['close', 'reload', 'duplicate', 'pin', 'mute'].includes(String(config.tab_dblclick_action || '').toLowerCase()) ? String(config.tab_dblclick_action).toLowerCase() : 'none';
            setSwitchState('btnWheelSwitchTabsToggle', !!config.wheel_switch_tabs);
            setSwitchState('btnTabHoverPreviewToggle', config.tab_hover_preview !== false);
            setSwitchState('btnShowFullUrlToggle', !!config.show_full_url);
            setSwitchState('btnSearchSuggestToggle', config.search_suggestions_enabled !== false);
            setSwitchState('btnShowAddrLockToggle', config.show_addr_lock !== false);
            setSwitchState('btnShowAddrHintToggle', config.show_addr_hint !== false);
            const selSpSide = document.getElementById('selSidePanelSide');
            if (selSpSide) selSpSide.value = String(config.side_panel_side || 'right').toLowerCase() === 'left' ? 'left' : 'right';
            const dockSel = document.getElementById('qsDockPos');
            if (dockSel) dockSel.value = String(tb.dock_position || 'top').toLowerCase() === 'bottom' ? 'bottom' : 'top';
            const vertSideSel = document.getElementById('qsVertSide');
            if (vertSideSel) vertSideSel.value = String(tb.vertical_side || 'left').toLowerCase() === 'right' ? 'right' : 'left';
            setSwitchState('qsVertAutoExpandToggle', !!tb.vertical_auto_expand);
            setSwitchState('qsTopbarAutoHideToggle', !!tb.auto_hide);

            // Sync Auto Day/Night Theme selector
            const autoModeSel = document.getElementById('selThemeScheduleMode');
            const lightSel = document.getElementById('selThemeLightId');
            const darkSel = document.getElementById('selThemeDarkId');
            const dayInp = document.getElementById('inpThemeDayStart');
            const nightInp = document.getElementById('inpThemeNightStart');
            const curAutoMode = ['system', 'schedule'].includes(String(config.theme_schedule_mode || '').toLowerCase())
                ? String(config.theme_schedule_mode).toLowerCase()
                : 'manual';
            if (autoModeSel) autoModeSel.value = curAutoMode;
            const fillThemeOpts = (sel, curId) => {
                if (!sel) return;
                sel.textContent = '';
                (themes || []).forEach((th) => {
                    const opt = document.createElement('option');
                    opt.value = th.id;
                    opt.textContent = th.name || th.id;
                    sel.appendChild(opt);
                });
                sel.value = curId;
            };
            fillThemeOpts(lightSel, config.theme_light_id || 'light');
            fillThemeOpts(darkSel, config.theme_dark_id || 'dark');
            if (lightSel) lightSel.style.display = curAutoMode !== 'manual' ? '' : 'none';
            if (darkSel) darkSel.style.display = curAutoMode !== 'manual' ? '' : 'none';
            if (dayInp) {
                dayInp.style.display = curAutoMode === 'schedule' ? '' : 'none';
                if (document.activeElement !== dayInp) dayInp.value = String(config.theme_day_start ?? 7);
            }
            if (nightInp) {
                nightInp.style.display = curAutoMode === 'schedule' ? '' : 'none';
                if (document.activeElement !== nightInp) nightInp.value = String(config.theme_night_start ?? 19);
            }
            if (typeof renderPowerWorkflowsStudio === 'function') renderPowerWorkflowsStudio();
            const incogPick = document.getElementById('qsIncogAccent');
            if (incogPick && document.activeElement !== incogPick) {
                incogPick.value = /^#[0-9a-f]{6}$/i.test(String(tk.incognito_accent || '')) ? tk.incognito_accent : '#8b5cf6';
            }
            const chromeCssEl = document.getElementById('qsChromeCss');
            if (chromeCssEl && document.activeElement !== chromeCssEl) chromeCssEl.value = String(tk.chrome_css || '');
            const pagesCssEl = document.getElementById('qsPagesCss');
            if (pagesCssEl && document.activeElement !== pagesCssEl) pagesCssEl.value = String(tk.pages_css || '');

            // Bilingual labels for Global Design Tokens & Full CSS Studio
            const zhTokens = isZh();
            setPlainRowI18n(document.getElementById('grpGlobalDesignTokens'), '全局 UI 设计变量（字体 · 圆角 · 毛玻璃 · 窗口按钮）', 'Global UI Design Tokens (Fonts · Radii · Glass · Controls)');
            setPlainRowI18n(document.getElementById('lblUiFonts'), '浏览器界面字体家族', 'Browser UI font families');
            setPlainRowI18n(document.getElementById('hintUiFonts'), '自定义顶栏、标签、菜单与所有内置页的正文/等宽字体；留空则保持默认布局字体。', 'Customize interface sans & monospace fonts across topbar, tabs, menus, and all internal pages. Leave blank for system default.');
            setPlainRowI18n(document.getElementById('btnResetDesignTokens'), '重置变量', 'Reset tokens');
            setPlainRowI18n(document.getElementById('lblRadiusScale'), '全局圆角缩放倍率', 'Global corner radius scale');
            setPlainRowI18n(document.getElementById('hintRadiusScale'), '0.0x 极简直角 · 1.0x 默认比例 · 1.8x 圆润胶囊风格，全局同步 HUD 与内置页。', '0.0x sharp brutalist · 1.0x studio default · 1.8x pill curves across HUD & internal pages.');
            setPlainRowI18n(document.getElementById('lblFontScale'), '界面字号整体缩放', 'Interface text size scale');
            setPlainRowI18n(document.getElementById('hintFontScale'), '统一缩放标签栏、菜单、起始页与设置页的字体大小（85% – 125%）。', 'Uniformly scale typography across tabs, menus, Start Page, and Settings (85% – 125%).');
            setPlainRowI18n(document.getElementById('lblGlassMaterial'), '全局毛玻璃模糊与透明度', 'Frosted glass blur & surface opacity');
            setPlainRowI18n(document.getElementById('hintGlassMaterial'), '为顶栏、底栏、命令框、右键菜单与弹窗开启半透明背景模糊效果。', 'Apply translucent backdrop blur to topbar, bottom dock, menus, and popovers.');
            setPlainRowI18n(document.getElementById('lblWinControlsStyle'), '窗口控制按钮风格与无痕强调色', 'Window control buttons & InPrivate accent');
            setPlainRowI18n(document.getElementById('hintWinControlsStyle'), '自由切换 Windows、macOS 红黄绿圆点或极简按钮风格，并自定义无痕模式主色。', 'Switch between Windows, macOS traffic lights, or minimal controls, plus custom InPrivate tint.');
            setPlainRowI18n(document.getElementById('grpFullCssStudio'), '完全自由 CSS 工作台（userChrome.css & userPages.css）', 'Full CSS Studio (Unrestricted userChrome.css & userPages.css)');
            setRichI18nText(document.getElementById('lblChromeCss'), '浏览器壳全局 CSS (`tokens.chrome_css`)', 'Browser Chrome CSS (`tokens.chrome_css`)', zhTokens);
            setRichI18nText(document.getElementById('hintChromeCss'), '直接注入 HUD Shadow DOM 末尾，支持任意选择器、`:hover`、`::after`、`@keyframes` 动画，可完全重写标签、菜单、工具栏与按钮样式。', 'Injected at the end of the HUD Shadow DOM. Supports any selector, `:hover`, `::after`, `@keyframes`, tabs, menus, and toolbars.', zhTokens);
            setRichI18nText(document.getElementById('lblPagesCss'), '全部内置页全局 CSS (`tokens.pages_css`)', 'Internal Pages CSS (`tokens.pages_css`)', zhTokens);
            setPlainRowI18n(document.getElementById('hintPagesCss'), '同时作用于起始页、设置页、书签页、历史记录与下载管理。', 'Applies globally to Start Page, Settings, Bookmarks, History, and Downloads.');
            setPlainRowI18n(document.getElementById('btnApplyFullCss'), '应用 CSS', 'Apply CSS');
            setPlainRowI18n(document.getElementById('btnClearFullCss'), '清空 CSS', 'Clear CSS');
            setPlainRowI18n(document.getElementById('btnOpenFontsDir'), '打开 fonts/', 'Open fonts/');
            setPlainRowI18n(document.getElementById('lblThemeAutoMode'), '自动日夜 / 跟随系统切换主题', 'Auto day / night theme switching');
            setPlainRowI18n(document.getElementById('hintThemeAutoMode'), '可手动选主题、自动跟随操作系统深浅色，或按早晚时间段自动切换两套主题。', 'Manually pick a theme, follow OS light/dark mode, or switch automatically on a daily schedule.');
            setPlainRowI18n(document.getElementById('lblLayoutFreedom'), '停靠方位、边栏自动展开与顶栏自动隐藏', 'Docking, auto-expand sidebar & auto-hide topbar');
            setPlainRowI18n(document.getElementById('hintLayoutFreedom'), '支持顶栏置顶/置底、垂直边栏靠左/靠右、Arc 风格窄图标悬停展开以及顶栏贴边自动隐藏。', 'Dock topbar top/bottom, dock vertical tabs left/right, collapse vertical tabs to an Arc-style hover rail, or auto-hide topbar.');
            setPlainRowI18n(document.getElementById('lblIconAndBrand'), '图标线条风格、Win11 原生材质与品牌名', 'Icon stroke style, Win11 native backdrop & brand name');
            setPlainRowI18n(document.getElementById('hintIconAndBrand'), '切换全局 SVG 图标粗细、开启 Windows 11 原生 Mica/Acrylic 窗口透底，或自定义浏览器品牌名。', 'Customize SVG icon weight, enable Windows 11 Mica/Acrylic window material, or rename browser branding.');
            setPlainRowI18n(document.getElementById('grpPowerWorkflows'), '自定义鼠标手势、划词按钮与命令链宏', 'Custom Gestures, Selection Actions & Command Chains');
            setPlainRowI18n(document.getElementById('lblCustomGestures'), '自定义右键鼠标手势映射', 'Custom mouse gestures (right-click drag)');
            setPlainRowI18n(document.getElementById('hintCustomGestures'), '为任意方向轨迹重新绑定动作，并自定义手势提示框颜色与边框强调粗细。', 'Remap any directional gesture or pick a custom gesture indicator accent color & stroke width.');
            setPlainRowI18n(document.getElementById('lblSelectionActions'), '自定义划词快捷按钮与右键菜单项', 'Custom text-selection buttons & context menu items');
            setRichI18nText(document.getElementById('hintSelectionActions'), '使用 `{selection}` 网址模板为划词浮窗添加自定义按钮（如 DeepL / ChatGPT / GitHub），并自由开关内置右键菜单项。', 'Add custom `{selection}` URL buttons to the selection floating bar and toggle built-in right-click menu items.', zhTokens);
            setPlainRowI18n(document.getElementById('lblCommandChains'), '命令链 / 一键宏（Ctrl+K 命令面板）', 'Command Chains (one-click macros in Ctrl+K)');
            setPlainRowI18n(document.getElementById('hintCommandChains'), '将多个浏览器动作串联成一条命名命令，按 Ctrl+K 即可一键执行整套工作流。', 'Combine multiple actions into a single named macro accessible from the Command Palette.');
            setPlainRowI18n(document.getElementById('btnAddSampleChain'), '+ 专注阅读命令链', '+ Zen Reading Chain');
            applySelectOptionsI18n('selThemeScheduleMode', { manual: '手动选择', system: '跟随系统深浅', schedule: '定时日夜切换' }, { manual: 'Manual', system: 'Follow OS', schedule: 'Day / Night Schedule' }, zhTokens);
            applySelectOptionsI18n('qsDockPos', { top: '顶栏置顶', bottom: '顶栏置底' }, { top: 'Dock Top', bottom: 'Dock Bottom' }, zhTokens);
            applySelectOptionsI18n('qsVertSide', { left: '边栏靠左', right: '边栏靠右' }, { left: 'Sidebar Left', right: 'Sidebar Right' }, zhTokens);
            setPlainRowI18n(document.getElementById('lblStartupMode'), '启动行为与固定启动页组', 'Startup behavior & fixed startup pages');
            setPlainRowI18n(document.getElementById('hintStartupMode'), '选择启动时恢复上次会话、打开干净起始页，或自动打开一组固定网址（每行一个）。', 'Choose whether launch restores previous tabs, opens a clean Start Page, or opens a custom set of URLs.');
            setPlainRowI18n(document.getElementById('lblTabBehavior'), '标签页打开位置、关闭落点与双击动作', 'Tab open position, close focus & double-click');
            setPlainRowI18n(document.getElementById('hintTabBehavior'), '自由定义新标签出现位置、关闭后聚焦逻辑、双击动作、滚轮切标签与悬停预览。', 'Fine-tune where new tabs open, which tab activates on close, double-click action, wheel switching, and hover cards.');
            setPlainRowI18n(document.getElementById('lblAddrDisplay'), '地址栏显示风格与在线搜索建议', 'Address bar display & live suggestions');
            setPlainRowI18n(document.getElementById('hintAddrDisplay'), '控制是否显示完整 URL、在线搜索联想、安全锁图标及快捷键提示角标。', 'Toggle full URL (https:// + www), remote search autocomplete, security icon, and shortcut badge.');
            setPlainRowI18n(document.getElementById('lblWebPanels'), '侧边栏自定义 Web Panels 与停靠侧', 'Side Panel custom Web Panels & dock side');
            setPlainRowI18n(document.getElementById('hintWebPanels'), '把任意常用网页（如 ChatGPT / DeepL / 文档）固定到侧边栏（Alt+S）并选择靠左或靠右弹出。', 'Pin any website (e.g. ChatGPT, DeepL, docs) inside the Side Panel (Alt+S) and choose left or right docking.');
            setPlainRowI18n(document.getElementById('lblScrollbarAndAnim'), '全局滚动条外观与界面动效速度', 'Global scrollbar style & UI animation speed');
            setPlainRowI18n(document.getElementById('hintScrollbarAndAnim'), '将全站及界面滚动条切换为系统默认、极细现代或隐藏，并调节过渡动画速率。', 'Switch web/UI scrollbars to system default, thin accent, or hidden, and control transition speed (0x instant – 1.5x smooth).');
            setPlainRowI18n(document.getElementById('lblReaderStudio'), '阅读模式排版与纸张主题', 'Reader Mode typography & paper theme');
            setPlainRowI18n(document.getElementById('hintReaderStudio'), '自定义阅读模式背景纸张色、字体类型、字号、行高与正文栏宽。', 'Customize Reader Mode paper tint, font family, size (14–28px), line height, and column width.');
            applySelectOptionsI18n('selStartupMode', { restore: '恢复上次会话（默认）', newtab: '打开空白起始页', urls: '打开指定一组网址' }, { restore: 'Restore previous session (default)', newtab: 'Open clean Start Page', urls: 'Open custom startup URLs' }, zhTokens);
            applySelectOptionsI18n('selNewTabPos', { end: '新标签：末尾', after_active: '新标签：当前右侧' }, { end: 'New tab: End', after_active: 'New tab: After active' }, zhTokens);
            applySelectOptionsI18n('selCloseTabFocus', { right: '关闭聚焦：右侧', left: '关闭聚焦：左侧', mru: '关闭聚焦：上次激活' }, { right: 'Close focus: Right', left: 'Close focus: Left', mru: 'Close focus: Last active' }, zhTokens);
            applySelectOptionsI18n('selTabDblClick', { none: '双击标签：无', close: '双击标签：关闭', reload: '双击标签：刷新', duplicate: '双击标签：复制', pin: '双击标签：固定', mute: '双击标签：静音' }, { none: 'Dbl-click: Off', close: 'Dbl-click: Close', reload: 'Dbl-click: Reload', duplicate: 'Dbl-click: Duplicate', pin: 'Dbl-click: Pin', mute: 'Dbl-click: Mute' }, zhTokens);
            applySelectOptionsI18n('selSidePanelSide', { right: '右侧弹出', left: '左侧弹出' }, { right: 'Dock Right', left: 'Dock Left' }, zhTokens);
            applySelectOptionsI18n('qsScrollbarStyle', { default: '滚动条：默认', thin: '滚动条：极细', hidden: '滚动条：隐藏' }, { default: 'Scrollbar: Default', thin: 'Scrollbar: Thin', hidden: 'Scrollbar: Hidden' }, zhTokens);
            applySelectOptionsI18n('qsAnimSpeed', { '0': '动效：0x 瞬切', '0.5': '动效：0.5x 疾速', '1': '动效：1.0x 标准', '1.5': '动效：1.5x 舒缓' }, { '0': 'Motion: 0x Instant', '0.5': 'Motion: 0.5x Fast', '1': 'Motion: 1.0x Normal', '1.5': 'Motion: 1.5x Relaxed' }, zhTokens);
            applySelectOptionsI18n('selPerfAnimQuality', { '0': '关闭（瞬切）', '0.5': '简洁快速 (0.5x)', '1': '标准流畅 (1.0x)', '1.5': '优雅舒缓 (1.5x)' }, { '0': 'Off (Instant)', '0.5': 'Fast (0.5x)', '1': 'Smooth (1.0x)', '1.5': 'Fluid (1.5x)' }, zhTokens);
            setPlainRowI18n(document.getElementById('btnOpenFullHistory'), '查看完整历史 →', 'Full history →');
            setPlainRowI18n(document.getElementById('btnImportAllBrowsers'), '一键导入全部', 'Import all');
            applySelectOptionsI18n('qsReaderTheme', { auto: '纸张：跟随主题', paper: '纸张：纯白', sepia: '纸张：暖黄护眼', dark: '纸张：暗夜' }, { auto: 'Theme: Auto', paper: 'Theme: Paper', sepia: 'Theme: Sepia', dark: 'Theme: Dark' }, zhTokens);
            applySelectOptionsI18n('qsReaderFont', { sans: '字体：无衬线', serif: '字体：衬线体', mono: '字体：等宽' }, { sans: 'Font: Sans', serif: 'Font: Serif', mono: 'Font: Mono' }, zhTokens);
            applySelectOptionsI18n('selPageFontPreset', {
                '': '跟随网页默认',
                "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif": '系统现代无衬线',
                "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif": '清雅中文无衬线',
                "'Noto Serif SC', 'Songti SC', Georgia, serif": '沉浸阅读衬线体',
                "'JetBrains Mono', Consolas, monospace": '代码等宽字体',
                '__custom__': '自定义字体…'
            }, {
                '': 'Site default',
                "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif": 'System Sans (Modern)',
                "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif": 'Clean CJK Sans',
                "'Noto Serif SC', 'Songti SC', Georgia, serif": 'Reading Serif',
                "'JetBrains Mono', Consolas, monospace": 'Monospace',
                '__custom__': 'Custom font...'
            }, zhTokens);
            applySelectOptionsI18n('selMinFontSize', { '0': '最小字号：关', '12': '12 px', '13': '13 px', '14': '14 px', '15': '15 px', '16': '16 px', '18': '18 px' }, { '0': 'Min: Off', '12': '12 px', '13': '13 px', '14': '14 px', '15': '15 px', '16': '16 px', '18': '18 px' }, zhTokens);
            applySelectOptionsI18n('selDownloadThreads', { '4': '4 线程', '8': '8 线程', '12': '12 线程', '16': '16 线程' }, { '4': '4 threads', '8': '8 threads', '12': '12 threads', '16': '16 threads' }, zhTokens);
            applySelectOptionsI18n('selTranslateProvider', { google: 'Google 翻译', bing: '必应翻译 (Bing)', youdao: '有道翻译' }, { google: 'Google Translate', bing: 'Bing Translator', youdao: 'Youdao Translate' }, zhTokens);
            applySelectOptionsI18n('selTabSleepMinutes', { '5': '空闲 5 分钟后', '15': '空闲 15 分钟后', '30': '空闲 30 分钟后', '60': '空闲 60 分钟后', '0': '永不休眠' }, { '5': 'After 5 minutes', '15': 'After 15 minutes', '30': 'After 30 minutes', '60': 'After 60 minutes', '0': 'Never sleep' }, zhTokens);
            applySelectOptionsI18n('selSyncInterval', { '5': '5 分钟', '15': '15 分钟', '30': '30 分钟', '60': '60 分钟' }, { '5': '5 min', '15': '15 min', '30': '30 min', '60': '60 min' }, zhTokens);
            applySelectOptionsI18n('qsUiFontSansPreset', {
                '': '系统默认 (Inter / Segoe UI)',
                "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif": '清雅中文无衬线',
                "'HarmonyOS Sans SC', 'MiSans', 'Microsoft YaHei', sans-serif": '鸿蒙 / 小米 Sans',
                "'LXGW WenKai', 'Noto Serif SC', Georgia, serif": '霞鹜文楷 / 衬线',
                "'JetBrains Mono', 'Cascadia Code', Consolas, monospace": '终端等宽界面',
                '__custom__': '自定义字体栈…'
            }, {
                '': 'System Default (Inter / Segoe UI)',
                "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif": 'Clean CJK Sans',
                "'HarmonyOS Sans SC', 'MiSans', 'Microsoft YaHei', sans-serif": 'HarmonyOS / MiSans',
                "'LXGW WenKai', 'Noto Serif SC', Georgia, serif": 'Editorial / WenKai',
                "'JetBrains Mono', 'Cascadia Code', Consolas, monospace": 'Terminal Mono UI',
                '__custom__': 'Custom font stack...'
            }, zhTokens);
            applySelectOptionsI18n('qsBackdropSel', { none: '窗口材质：关闭', mica: 'Win11 Mica 云母', acrylic: 'Win11 亚克力', tabbed: 'Mica Tabbed' }, { none: 'Backdrop: Off', mica: 'Win11 Mica', acrylic: 'Win11 Acrylic', tabbed: 'Mica Tabbed' }, zhTokens);
            [
                ['inputDownloadsDir', '默认系统下载目录', 'Default system Downloads folder'],
                ['inpSelActLabel', '动作名称（如：查词典）', 'Action label (e.g. Dictionary)'],
                ['inputShieldPin1', '输入 4–12 位数字/字母 PIN', 'Enter 4–12 char PIN'],
                ['inputShieldPin2', '再次确认 PIN', 'Confirm PIN'],
                ['inputVaultNote', '备注（可选）', 'Note (optional)'],
                ['inputSyncToken', '访问令牌 / 应用密码', 'Access token / App password'],
                ['pubExtName', '扩展名称', 'Extension name'],
                ['pubExtAuthor', '作者名', 'Author'],
                ['pubExtDesc', '一句话简介', 'Short description'],
                ['qsUiFontSans', "无衬线字体（如 'Inter', 'Microsoft YaHei', sans-serif）", "Sans font (e.g. 'Inter', 'Microsoft YaHei', sans-serif)"],
                ['qsUiFontMono', "等宽字体（如 'JetBrains Mono', Consolas, monospace）", "Mono font (e.g. 'JetBrains Mono', 'Cascadia Code', monospace)"],
                ['qsBrandName', '品牌名（Fynexo）', 'Brand (Fynexo)'],
            ].forEach(([id, zhPh, enPh]) => {
                const el = document.getElementById(id);
                if (el) el.placeholder = zhTokens ? zhPh : enPh;
            });
            setPlainRowI18n(document.getElementById('lblWheelTabs'), '滚轮切标签', 'Wheel switch');
            setPlainRowI18n(document.getElementById('lblHoverCard'), '悬停预览', 'Hover preview');
            setPlainRowI18n(document.getElementById('lblFullUrl'), '完整网址', 'Full URL');
            setPlainRowI18n(document.getElementById('lblSearchSuggest'), '搜索联想', 'Suggestions');
            setPlainRowI18n(document.getElementById('lblAddrLock'), '安全锁', 'Lock');
            setPlainRowI18n(document.getElementById('lblAddrHint'), '角标提示', 'Hint');
            const brandSideEl = document.getElementById('sidebarFooterText');
            if (brandSideEl) {
                const bn = String((styles && styles.tokens && styles.tokens.brand_name) || '').trim() || 'Fynexo';
                const isPow = document.documentElement.dataset.settingsTier === 'power';
                brandSideEl.textContent = isPow ? `${bn} Studio · v${appVersion}` : `${bn} · v${appVersion}`;
            }
            setSwitchState('qsBtnDlToggle', tb.show_downloads_btn !== false);

            if (styles.address_bar) {
                document.getElementById('qsAddrMode').value = (styles.address_bar.mode || 'inline').toLowerCase() === 'modal' ? 'modal' : 'inline';
                document.getElementById('qsAddrPos').value = styles.address_bar.position || 'center';
                setInputIfNotFocused('qsAddrWidth', styles.address_bar.width || '340px');
            }
            if (styles.tabs) {
                setInputIfNotFocused('qsTabHeight', styles.tabs.height || '36px');
                setInputIfNotFocused('qsTabWidth', styles.tabs.width || '152px');
                setInputIfNotFocused('qsTabRadius', styles.tabs.border_radius || '7px');
                setInputIfNotFocused('qsTabGap', styles.tabs.gap || '0px');
                setSwitchState('qsTabDotToggle', styles.tabs.show_indicator_dot !== false);
            }
            if (styles.mobile_bar) {
                document.getElementById('qsMobilePos').value = styles.mobile_bar.position || 'bottom';
                setInputIfNotFocused('qsMobileHeight', styles.mobile_bar.height || '54px');
            }
            const fullW = !styles.settings_page || styles.settings_page.full_width !== false;
            setSwitchState('qsFullWidthToggle', fullW);

            const nt = styles.newtab || {};
            setInputIfNotFocused('qsNtTitle', nt.title !== undefined ? nt.title : 'Fynexo');
            setInputIfNotFocused('qsNtSub', nt.subtitle !== undefined ? nt.subtitle : 'Modular studio browser · Deeply customizable UI & workflows');
            document.getElementById('qsNtCols').value = String(Number(nt.shortcuts_columns) || 0);
            setSwitchState('qsNtClockToggle', nt.show_clock !== false);
            setSwitchState('qsNt24hToggle', nt.use_24h_clock !== false);
            setSwitchState('qsNtScToggle', nt.show_shortcuts !== false);
            setSwitchState('qsNtHistToggle', nt.show_history !== false);
            setInputIfNotFocused('qsNtWallpaper', nt.background_image || '');
            setInputIfNotFocused('qsNtDim', String(nt.background_dim !== undefined ? nt.background_dim : 45));
            setInputIfNotFocused('qsNtBlur', String(nt.background_blur || 0));

            const editor = document.getElementById('jsonEditor');
            const stylesSec = document.getElementById('sec-styles');
            if (editor && document.activeElement !== editor) {
                if (stylesSec && stylesSec.classList.contains('active')) {
                    editor.value = JSON.stringify(styles, null, 2);
                    jsonEditorDirty = false;
                } else {
                    jsonEditorDirty = true;
                }
            }
            setJsonStatus(false, isZh()
                ? '就绪 — 可直接在右侧修改 JSON（Ctrl+S 生效）。'
                : 'Ready — edit JSON directly (Ctrl+S to apply).');
            if (typeof updateStudioLivePreview === 'function') updateStudioLivePreview();
            applySettingsLocalization();
        }

        function setJsonStatus(isError, msg) {
            const box = document.getElementById('jsonStatus');
            const txt = document.getElementById('jsonStatusText');
            box.classList.toggle('error', isError);
            txt.textContent = msg;
        }

        function saveConfig(msg) {
            sendIpc({ type: 'SAVE_CONFIG', config: config });
            showToast(msg || (isZh() ? '设置已保存' : 'Preferences saved'));
        }

        function pushStyles(msg) {
            document.getElementById('jsonEditor').value = JSON.stringify(styles, null, 2);
            applySettingsSurface();
            syncFormControls();
            sendIpc({ type: 'SAVE_STYLES', styles: styles });
            setJsonStatus(false, isZh() ? '已实时应用并保存到 styles.json。' : 'Applied live and persisted to styles.json.');
            showToast(msg || (isZh() ? '界面样式已更新' : 'Styles updated'));
        }

        function bindJsonFilePicker(btnId, inputId, ipcType, extraProps) {
            const inp = document.getElementById(inputId);
            document.getElementById(btnId).onclick = () => inp.click();
            inp.addEventListener('change', (e) => {
                const files = Array.from(e.target.files || []);
                files.forEach(file => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        sendIpc(Object.assign({
                            type: ipcType,
                            json: String(reader.result || ''),
                            filename: file.name || 'custom.json'
                        }, extraProps || {}));
                    };
                    reader.readAsText(file, 'utf-8');
                });
                e.target.value = '';
            });
        }

        document.getElementById('btnExportBundle').onclick = () => sendIpc({ type: 'EXPORT_FULL_SETUP' });
        bindJsonFilePicker('btnImportBundle', 'fileImportBundle', 'IMPORT_FULL_SETUP_JSON');

        bindJsonFilePicker('btnImportTheme', 'fileImportTheme', 'IMPORT_THEME_JSON');
        document.getElementById('btnExportTheme').onclick = () => sendIpc({ type: 'EXPORT_THEME', id: config.theme });
        const btnExportFullTheme = document.getElementById('btnExportFullTheme');
        if (btnExportFullTheme) {
            btnExportFullTheme.onclick = () => sendIpc({ type: 'EXPORT_THEME', id: config.theme, include_styles: true });
        }
        document.getElementById('btnOpenThemesDir').onclick = () => sendIpc({ type: 'OPEN_THEMES_DIR' });
        document.getElementById('btnCopyThemesDir').onclick = () => {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(themesDir).then(() => {
                    showToast(isZh() ? '已复制主题文件夹路径' : 'Copied themes folder path');
                }).catch(() => sendIpc({ type: 'OPEN_THEMES_DIR' }));
            } else {
                sendIpc({ type: 'OPEN_THEMES_DIR' });
            }
        };

        document.getElementById('btnCustomColorsToggle').onclick = () => {
            styles.colors = styles.colors || {};
            if (!styles.colors.use_custom_colors) {
                const cur = resolveThemePalette();
                styles.colors = Object.assign({
                    bg: cur.bg, panel: cur.panel, surface: cur.surface, elevated: cur.elevated,
                    border: '#222228', border_hover: '#34343e', fg: cur.fg,
                    secondary: cur.secondary, muted: cur.muted, accent: cur.accent,
                    accent_bg: cur.accentBg, hover: cur.hover
                }, styles.colors, { use_custom_colors: true });
            } else {
                styles.colors.use_custom_colors = false;
            }
            renderColorTokensStudio();
            pushStyles(styles.colors.use_custom_colors
                ? (isZh() ? '已启用自定义调色盘' : 'Visual color designer enabled')
                : (isZh() ? '已恢复使用主题预设配色' : 'Using JSON theme preset'));
        };

        const saveThemePackAction = (includeFullStyles) => {
            const rawName = document.getElementById('inputNewThemeName').value.trim() || 'My Studio Theme';
            const slug = rawName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'custom-theme';
            const presetObj = {
                id: slug,
                name: rawName,
                description: includeFullStyles
                    ? 'Full Theme Pack (Colors + Fonts + Tokens + CSS)'
                    : 'Created in Fynexo Visual Palette Designer',
                colors: styles.colors || resolveThemePalette()
            };
            if (includeFullStyles) {
                presetObj.styles = {
                    tokens: styles.tokens || {},
                    topbar: styles.topbar || {},
                    tabs: styles.tabs || {},
                    address_bar: styles.address_bar || {},
                    newtab: styles.newtab || {}
                };
            }
            sendIpc({
                type: 'IMPORT_THEME_JSON',
                json: JSON.stringify(presetObj, null, 2),
                filename: slug + '.json'
            });
            document.getElementById('inputNewThemeName').value = '';
        };
        document.getElementById('btnSaveAsTheme').onclick = () => saveThemePackAction(false);
        const btnSaveFullPack = document.getElementById('btnSaveFullThemePack');
        if (btnSaveFullPack) {
            btnSaveFullPack.onclick = () => saveThemePackAction(true);
        }

        document.getElementById('btnAddEngine').onclick = () => {
            const zh = isZh();
            const nm = document.getElementById('inputEngName').value.trim();
            const u = document.getElementById('inputEngUrl').value.trim();
            if (!nm || !u) return showToast(zh ? '请输入搜索引擎名称与网址' : 'Enter engine name and URL');
            const id = nm.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || ('eng-' + Date.now());
            const list = getEngines().slice();
            const fullUrl = /^https?:\/\//i.test(u) ? u : ('https://' + u);
            const existingIdx = list.findIndex(x => x.id === id);
            if (existingIdx >= 0) list[existingIdx] = { id, name: nm, url: fullUrl };
            else list.push({ id, name: nm, url: fullUrl });
            config.search_engines = list;
            config.search_engine = id;
            document.getElementById('inputEngName').value = '';
            document.getElementById('inputEngUrl').value = '';
            renderEngineTable();
            saveConfig(zh ? `已添加并切换搜索引擎：${nm}` : `Added search engine: ${nm}`);
        };

        document.getElementById('btnAddBang').onclick = () => {
            const zh = isZh();
            let trig = document.getElementById('inputBangTrig').value.trim().toLowerCase();
            const nm = document.getElementById('inputBangName').value.trim();
            const u = document.getElementById('inputBangUrl').value.trim();
            if (!trig || !u) return showToast(zh ? '请输入 !指令 与搜索网址模板' : 'Enter !trigger and search URL');
            if (!trig.startsWith('!')) trig = '!' + trig;
            const fullUrl = /^https?:\/\//i.test(u) ? u : ('https://' + u);
            const list = getBangs().filter(x => (x.trigger || '').toLowerCase() !== trig);
            list.push({ trigger: trig, name: nm || trig.slice(1), url: fullUrl });
            config.bangs = list;
            document.getElementById('inputBangTrig').value = '';
            document.getElementById('inputBangName').value = '';
            document.getElementById('inputBangUrl').value = '';
            renderBangsTable();
            saveConfig(zh ? `已保存 !Bang 指令：${trig}` : `Saved bang ${trig}`);
        };

        function normalizeHomepageInput(raw) {
            const val = String(raw || '').trim();
            if (!val) return 'fynexo://newtab';
            const lower = val.toLowerCase();
            if (lower === 'newtab' || lower === 'fynexo:newtab' || lower === 'about:newtab') return 'fynexo://newtab';
            if (lower === 'settings' || lower === 'fynexo:settings' || lower === 'about:settings') return 'fynexo://settings';
            if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
                return null;
            }
            if (/^(https?|fynexo):\/\//i.test(val)) return val;
            if (/^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?(\/.*)?$/i.test(val)) {
                return 'http://' + val;
            }
            return 'https://' + val;
        }

        function isAbsoluteFsPath(raw) {
            const s = String(raw || '').trim();
            if (!s) return true;
            return /^[a-zA-Z]:[\\/]/.test(s) || s.startsWith('\\\\') || s.startsWith('/');
        }

        function bindDebouncedCommit(el, commitFn, delayMs) {
            if (!el) return;
            let timer = null;
            const run = (immediate) => {
                if (timer) { clearTimeout(timer); timer = null; }
                commitFn(immediate);
            };
            el.addEventListener('input', () => {
                if (timer) clearTimeout(timer);
                timer = setTimeout(() => { timer = null; commitFn(false); }, delayMs || 650);
            });
            el.addEventListener('change', () => run(true));
            el.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    run(true);
                    el.blur();
                }
            });
        }

        const inputHp = document.getElementById('inputHomepage');
        bindDebouncedCommit(inputHp, (immediate) => {
            const norm = normalizeHomepageInput(inputHp.value);
            if (!norm) {
                if (immediate) {
                    inputHp.value = config.homepage || 'fynexo://newtab';
                    showToast(isZh() ? '不支持不安全的协议，已恢复原主页' : 'Unsafe protocol rejected');
                }
                return;
            }
            if (norm !== config.homepage) {
                config.homepage = norm;
                if (immediate) inputHp.value = norm;
                saveConfig(isZh() ? '已更新新标签页地址' : 'Homepage updated');
            }
        }, 700);
        const inputDlDir = document.getElementById('inputDownloadsDir');
        bindDebouncedCommit(inputDlDir, (immediate) => {
            const raw = inputDlDir.value.trim();
            if (raw && !isAbsoluteFsPath(raw)) {
                if (immediate) {
                    showToast(isZh() ? '请输入完整绝对路径（如 D:\\Downloads）' : 'Enter a full absolute folder path (e.g. D:\\Downloads)');
                }
                return;
            }
            if (raw !== (config.downloads_dir || '')) {
                config.downloads_dir = raw;
                saveConfig(config.downloads_dir
                    ? (isZh() ? '已更新下载保存目录' : 'Downloads folder updated')
                    : (isZh() ? '已恢复默认下载目录' : 'Restored default Downloads folder'));
            }
        }, 700);
        const btnBrowseDlDir = document.getElementById('btnBrowseDownloadsDir');
        if (btnBrowseDlDir) {
            btnBrowseDlDir.onclick = () => {
                sendIpc({ type: 'BROWSE_DOWNLOADS_DIR' });
            };
        }
        const btnResetDlDir = document.getElementById('btnResetDownloadsDir');
        if (btnResetDlDir) {
            btnResetDlDir.onclick = () => {
                config.downloads_dir = '';
                syncFormControls();
                saveConfig(isZh() ? '已恢复系统默认下载目录' : 'Restored default Downloads folder');
            };
        }
        const btnAskDl = document.getElementById('btnAskDownloadToggle');
        if (btnAskDl) {
            btnAskDl.onclick = () => {
                config.ask_download_location = !config.ask_download_location;
                syncFormControls();
                saveConfig(isZh()
                    ? (config.ask_download_location ? '已开启下载前询问保存位置' : '已关闭下载前询问')
                    : (config.ask_download_location ? 'Will ask where to save each file' : 'Auto-save to Downloads folder'));
            };
        }
        const selTransEl = document.getElementById('selTranslateProvider');
        if (selTransEl) {
            selTransEl.onchange = (e) => {
                config.translate_provider = String(e.target.value || 'google');
                saveConfig(isZh() ? '已更新网页翻译引擎' : 'Translation service updated');
            };
        }
        const btnDefBrowserEl = document.getElementById('btnSetDefaultBrowser');
        if (btnDefBrowserEl) {
            btnDefBrowserEl.onclick = () => {
                sendIpc({ type: 'REGISTER_DEFAULT_BROWSER' });
            };
        }
        const btnReopenObEl = document.getElementById('btnReopenOnboarding');
        if (btnReopenObEl) {
            btnReopenObEl.onclick = () => {
                config.onboarding_completed = false;
                sendIpc({ type: 'PATCH_HUD_PREFS', onboarding_completed: false });
                sendIpc({ type: 'NAVIGATE', url: 'fynexo://newtab' });
            };
        }
        const btnCheckUpdEl = document.getElementById('btnCheckAppUpdate');
        if (btnCheckUpdEl) {
            btnCheckUpdEl.onclick = () => {
                const zh = isZh();
                btnCheckUpdEl.disabled = true;
                btnCheckUpdEl.textContent = zh ? '检查中...' : 'Checking...';
                const hintEl = document.getElementById('updateStatusHint');
                if (hintEl) {
                    hintEl.style.display = 'block';
                    hintEl.textContent = zh ? '正在连接 GitHub Releases 检查最新版本...' : 'Checking GitHub Releases for the latest version...';
                }
                sendIpc({ type: 'CHECK_APP_UPDATE' });
            };
        }
        window.__fynexo_on_update_check__ = function(res) {
            const zh = isZh();
            const btn = document.getElementById('btnCheckAppUpdate');
            if (btn) {
                btn.disabled = false;
                btn.textContent = zh ? '检查更新' : 'Check updates';
            }
            const hintEl = document.getElementById('updateStatusHint');
            if (!hintEl || !res) return;
            hintEl.style.display = 'block';
            hintEl.textContent = '';
            const cur = String(res.current_version || appVersion || '0.1.0');
            const lat = String(res.latest_version || '');
            const relUrl = String(res.release_url || 'https://github.com/HorizoraLabs/fynexo/releases');
            const msgSpan = document.createElement('span');
            if (res.status === 'update_available' && lat) {
                msgSpan.textContent = zh
                    ? `发现新版本 v${lat}（当前 v${cur}） `
                    : `New version v${lat} available (current v${cur}) `;
                hintEl.appendChild(msgSpan);
                const openBtn = document.createElement('button');
                openBtn.type = 'button';
                openBtn.className = 'action-btn compact';
                openBtn.style.marginLeft = '6px';
                openBtn.textContent = zh ? '前往下载' : 'Download release';
                openBtn.onclick = () => sendIpc({ type: 'NEW_TAB', url: relUrl });
                hintEl.appendChild(openBtn);
            } else if (res.status === 'up_to_date') {
                msgSpan.textContent = zh
                    ? `当前已是最新版本 (v${cur})`
                    : `You are up to date (v${cur})`;
                hintEl.appendChild(msgSpan);
            } else if (res.status === 'no_release') {
                msgSpan.textContent = zh
                    ? `当前运行开发版本 v${cur}（尚未发布公开 Release）`
                    : `Running v${cur} (no public GitHub Release published yet)`;
                hintEl.appendChild(msgSpan);
            } else if (res.status === 'manual') {
                msgSpan.textContent = zh
                    ? `当前版本 v${cur} `
                    : `Current version v${cur} `;
                hintEl.appendChild(msgSpan);
                const openBtn = document.createElement('button');
                openBtn.type = 'button';
                openBtn.className = 'action-btn compact';
                openBtn.style.marginLeft = '6px';
                openBtn.textContent = zh ? '查看 Releases' : 'View Releases';
                openBtn.onclick = () => sendIpc({ type: 'NEW_TAB', url: relUrl });
                hintEl.appendChild(openBtn);
            } else {
                msgSpan.textContent = zh
                    ? `检查更新失败：${res.error || '网络异常'}`
                    : `Update check failed: ${res.error || 'Network error'}`;
                hintEl.appendChild(msgSpan);
            }
        };
        document.querySelectorAll('.preset-chip').forEach(chip => {
            chip.onclick = () => {
                const hp = chip.dataset.hp;
                if (hp) {
                    config.homepage = hp;
                    inputHp.value = hp;
                    saveConfig((isZh() ? '已设置主页：' : 'Homepage: ') + hp);
                }
            };
        });

        const selInterfaceLangEl = document.getElementById('selInterfaceLang');
        if (selInterfaceLangEl) {
            if (typeof FynexoI18n !== 'undefined' && Array.isArray(FynexoI18n.SUPPORTED_LOCALES)) {
                selInterfaceLangEl.textContent = '';
                FynexoI18n.SUPPORTED_LOCALES.forEach((loc) => {
                    const opt = document.createElement('option');
                    opt.value = loc.code;
                    opt.textContent = loc.label;
                    selInterfaceLangEl.appendChild(opt);
                });
            }
            selInterfaceLangEl.onchange = (e) => {
                const nextLang = typeof FynexoI18n !== 'undefined'
                    ? FynexoI18n.normalizeLocale(e.target.value)
                    : (e.target.value === 'en' ? 'en' : 'zh');
                config.language = nextLang;
                renderAllSections();
                saveConfig(isZh() ? '已切换界面语言' : 'Interface language updated');
            };
        }

        document.querySelectorAll('#uaModeGroup .seg-btn').forEach(btn => {
            btn.onclick = () => {
                config.user_agent_mode = btn.dataset.ua;
                syncFormControls();
                saveConfig((isZh() ? 'UA 模式：' : 'User-Agent mode: ') + btn.textContent);
            };
        });
        const customUaInputEl = document.getElementById('inputCustomUa');
        bindDebouncedCommit(customUaInputEl, () => {
            const nextUa = customUaInputEl.value.trim();
            if (nextUa !== (config.custom_user_agent || '')) {
                config.custom_user_agent = nextUa;
                saveConfig(isZh() ? '已更新自定义 User-Agent' : 'Custom User-Agent updated');
            }
        }, 700);
        document.getElementById('btnZoomOut').onclick = () => sendIpc({ type: 'SET_ZOOM', delta: -0.1 });
        document.getElementById('btnZoomReset').onclick = () => sendIpc({ type: 'SET_ZOOM', zoom: 1.0 });
        document.getElementById('btnZoomIn').onclick = () => sendIpc({ type: 'SET_ZOOM', delta: 0.1 });

        function bindTwoClickConfirm(btnId, onConfirm) {
            const btn = document.getElementById(btnId);
            if (!btn) return;
            let armed = false;
            let timer = null;
            let origText = '';
            const reset = () => {
                armed = false;
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                if (origText) btn.textContent = origText;
            };
            btn.onclick = () => {
                if (!armed) {
                    armed = true;
                    origText = btn.textContent || '';
                    btn.textContent = isZh() ? '再次点击确认' : 'Click to confirm';
                    timer = setTimeout(reset, 3500);
                    return;
                }
                reset();
                onConfirm();
            };
        }

        bindJsonFilePicker('btnImportShortcuts', 'fileImportShortcuts', 'IMPORT_SHORTCUTS_JSON', { merge: true });
        document.getElementById('btnExportShortcuts').onclick = () => sendIpc({ type: 'EXPORT_SHORTCUTS' });
        bindTwoClickConfirm('btnResetShortcuts', () => sendIpc({ type: 'RESET_SHORTCUTS' }));
        document.getElementById('btnAddShortcut').onclick = () => {
            const u = document.getElementById('inputScUrl').value.trim();
            const t = document.getElementById('inputScTitle').value.trim();
            const fEl = document.getElementById('inputScFolder');
            const f = fEl ? fEl.value.trim() : '';
            if (!u) return showToast(isZh() ? '请输入快捷网站网址' : 'Enter shortcut URL');
            sendIpc({ type: 'ADD_BOOKMARK', title: t, url: u, folder: f });
            document.getElementById('inputScTitle').value = '';
            document.getElementById('inputScUrl').value = '';
            if (fEl) fEl.value = '';
        };

        document.querySelectorAll('#windowModeGroup .seg-btn').forEach(btn => {
            btn.onclick = () => {
                config.window_mode = btn.dataset.wm === 'single' ? 'single' : 'multi';
                syncFormControls();
                saveConfig(config.window_mode === 'single'
                    ? (isZh() ? '已切换为单窗口模式' : 'Switched to Single-Window mode')
                    : (isZh() ? '已切换为多窗口模式（默认）' : 'Switched to Multi-Window mode'));
            };
        });
        document.getElementById('btnIncognitoToggle').onclick = () => {
            config.incognito = !config.incognito;
            syncFormControls();
            saveConfig(config.incognito
                ? (isZh() ? '已开启无痕模式' : 'Private mode active')
                : (isZh() ? '已关闭无痕模式' : 'Private mode off'));
        };
        const btnBiometricLockEl = document.getElementById('btnBiometricLockToggle');
        if (btnBiometricLockEl) {
            btnBiometricLockEl.onclick = () => {
                const nextVal = !config.biometric_lock;
                const applyToggle = () => {
                    config.biometric_lock = nextVal;
                    syncFormControls();
                    saveConfig(config.biometric_lock
                        ? (isZh() ? '已开启生物识别保护' : 'Biometric lock enabled')
                        : (isZh() ? '已关闭生物识别保护' : 'Biometric lock disabled'));
                };
                if (!nextVal && typeof window.__fynexo_request_biometric__ === 'function') {
                    window.__fynexo_request_biometric__(
                        isZh() ? '验证以关闭生物识别保护' : 'Verify to disable biometric lock',
                        applyToggle
                    );
                    return;
                }
                applyToggle();
            };
        }
        document.getElementById('btnHttpsFirstToggle').onclick = () => {
            config.https_first = !(config.https_first !== false);
            syncFormControls();
            saveConfig(config.https_first
                ? (isZh() ? '已开启 HTTPS 优先加密连接' : 'HTTPS-First enabled')
                : (isZh() ? '已关闭 HTTPS 优先自动升级' : 'HTTPS-First disabled'));
        };
        const btnCleanUrlsToggle = document.getElementById('btnCleanUrlsToggle');
        if (btnCleanUrlsToggle) {
            btnCleanUrlsToggle.onclick = () => {
                config.clean_urls = !(config.clean_urls !== false);
                syncFormControls();
                saveConfig(config.clean_urls
                    ? (isZh() ? '已开启链接追踪净化与外链直达' : 'Clean URLs & redirect skipper enabled')
                    : (isZh() ? '已关闭链接追踪净化' : 'Clean URLs disabled'));
            };
        }
        const btnFilterNsfwHistoryToggle = document.getElementById('btnFilterNsfwHistoryToggle');
        if (btnFilterNsfwHistoryToggle) {
            btnFilterNsfwHistoryToggle.onclick = () => {
                config.filter_nsfw_history = !(config.filter_nsfw_history !== false);
                syncFormControls();
                saveConfig(config.filter_nsfw_history
                    ? (isZh() ? '已开启 18+ 网页自动隐私过滤' : '18+ auto history filter enabled')
                    : (isZh() ? '已关闭 18+ 网页自动隐私过滤' : '18+ auto history filter disabled'));
            };
        }
        const btnFilterNsfwSessionToggle = document.getElementById('btnFilterNsfwSessionToggle');
        if (btnFilterNsfwSessionToggle) {
            btnFilterNsfwSessionToggle.onclick = () => {
                config.filter_nsfw_session = !(config.filter_nsfw_session !== false);
                syncFormControls();
                saveConfig(config.filter_nsfw_session
                    ? (isZh() ? '已开启：重启时不恢复敏感标签页' : 'Sensitive tabs excluded from session restore')
                    : (isZh() ? '已关闭敏感标签页会话排除' : 'Sensitive tabs allowed in session restore'));
            };
        }
        function renderPrivateDomainsList() {
            const box = document.getElementById('privateDomainsList');
            if (!box) return;
            box.textContent = '';
            const list = Array.isArray(config.private_history_domains) ? config.private_history_domains : [];
            if (list.length === 0) {
                const empty = document.createElement('span');
                empty.className = 'set-hint';
                empty.textContent = isZh()
                    ? '尚未添加自定义私密域名（内置 RTA 标签与主流 18+ 域名库已自动生效）。'
                    : 'No custom private domains yet (built-in RTA tag & adult domain detection is active).';
                box.appendChild(empty);
                return;
            }
            list.forEach((dom) => {
                const chip = document.createElement('span');
                chip.style.cssText =
                    'display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:var(--fnx-surface);border:1px solid var(--fnx-border);font-size:12px;font-family:var(--font-mono);color:var(--fnx-fg);';
                const txt = document.createElement('span');
                txt.textContent = dom;
                const rm = document.createElement('button');
                rm.type = 'button';
                rm.textContent = '×';
                rm.title = isZh() ? '移除域名' : 'Remove domain';
                rm.style.cssText =
                    'border:none;background:transparent;color:var(--fnx-muted);cursor:pointer;font-size:13px;line-height:1;padding:0 2px;';
                rm.onclick = () => {
                    config.private_history_domains = (config.private_history_domains || []).filter((x) => x !== dom);
                    renderPrivateDomainsList();
                    saveConfig(isZh() ? `已移除私密域名 ${dom}` : `Removed private domain ${dom}`);
                };
                chip.appendChild(txt);
                chip.appendChild(rm);
                box.appendChild(chip);
            });
        }
        function addPrivateDomainFromInput() {
            const inp = document.getElementById('inputPrivateDomain');
            if (!inp) return;
            let raw = String(inp.value || '').trim().toLowerCase();
            raw = raw.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].split(':')[0].replace(/^\*\./, '').replace(/^www\./, '').replace(/\.$/, '');
            if (!raw || raw.indexOf('.') === -1 || !/^[a-z0-9.-]+$/.test(raw)) {
                showToast(isZh() ? '请输入有效域名（例如 example.com）' : 'Enter a valid domain (e.g. example.com)');
                return;
            }
            const cur = Array.isArray(config.private_history_domains) ? config.private_history_domains.slice() : [];
            if (cur.indexOf(raw) === -1) {
                cur.push(raw);
                config.private_history_domains = cur;
                renderPrivateDomainsList();
                saveConfig(isZh() ? `已添加私密域名 ${raw}` : `Added private domain ${raw}`);
            }
            inp.value = '';
        }
        const btnAddPrivDom = document.getElementById('btnAddPrivateDomain');
        if (btnAddPrivDom) btnAddPrivDom.onclick = addPrivateDomainFromInput;
        const inputPrivDom = document.getElementById('inputPrivateDomain');
        if (inputPrivDom) {
            inputPrivDom.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    addPrivateDomainFromInput();
                }
            });
        }
        const btnPurgeNsfwHistory = document.getElementById('btnPurgeNsfwHistory');
        if (btnPurgeNsfwHistory) {
            btnPurgeNsfwHistory.onclick = () => {
                sendIpc({ type: 'PURGE_NSFW_HISTORY' });
            };
        }
        const btnSelectionPopupToggle = document.getElementById('btnSelectionPopupToggle');
        if (btnSelectionPopupToggle) {
            btnSelectionPopupToggle.onclick = () => {
                config.selection_popup = !(config.selection_popup !== false);
                syncFormControls();
                saveConfig(config.selection_popup
                    ? (isZh() ? '已开启网页划词快捷浮窗' : 'Selection floating toolbar enabled')
                    : (isZh() ? '已关闭网页划词快捷浮窗' : 'Selection floating toolbar disabled'));
            };
        }
        const PERF_PRESET_DEFS = {
            ultra_low: {
                titleZh: '极低', titleEn: 'Ultra Low',
                tagZh: '4GB / 极限省电', tagEn: 'Battery / 4GB',
                ramZh: '~90 – 130 MB RAM', ramEn: '~90 – 130 MB RAM',
                descZh: '只留当前活动标签、5 分钟休眠、开启 Zero-FX 与激进内存整理。',
                descEn: 'Active tab only, 5m sleep, Zero-FX visuals, trims RAM aggressively.'
            },
            low: {
                titleZh: '低（Edge 推荐）', titleEn: 'Low (Edge Eco)',
                tagZh: '默认推荐', tagEn: 'Recommended',
                ramZh: '~135 – 210 MB RAM', ramEn: '~135 – 210 MB RAM',
                descZh: '普通浏览全体验，开启 Edge 同款能效压缩将后台功耗压至极限。',
                descEn: 'Normal browser experience with Edge-style background memory compression.'
            },
            medium: {
                titleZh: '一般', titleEn: 'Medium',
                tagZh: '均衡多开', tagEn: 'Balanced',
                ramZh: '~230 – 370 MB RAM', ramEn: '~230 – 370 MB RAM',
                descZh: '保留最多 5 个常用网页热切换不重载，30 分钟闲置后自动休眠。',
                descEn: 'Keeps up to 5 recent tabs warm in memory, 30m idle sleep.'
            },
            high: {
                titleZh: '高（流畅性能）', titleEn: 'High',
                tagZh: '零冻结全开', tagEn: 'Max Smooth',
                ramZh: '~440 – 720+ MB RAM', ramEn: '~440 – 720+ MB RAM',
                descZh: '最多 8 个后台标签与 3 个热缓冲常驻，永不休眠且关闭能效限制。',
                descEn: 'Up to 8 live tabs with 3 hot buffers and auto-sleep disabled.'
            }
        };

        function cacheSlotLimitFor(mode) {
            switch (String(mode || 'balanced').toLowerCase()) {
                case 'minimal': return 1;
                case 'eco': return 2;
                case 'medium': return 5;
                case 'smooth': return 8;
                default: return 3;
            }
        }

        function countHeavyExtensions(cfg) {
            return [
                cfg.ext_side_panel,
                cfg.ext_reader_mode,
                cfg.ext_yt_ad_skipper,
                cfg.ext_gh_harmonizer,
                cfg.ext_media_booster
            ].filter(Boolean).length;
        }

        function estimateConfigRam(cfg) {
            const slots = Math.max(0, cacheSlotLimitFor(cfg.tab_cache_mode) - 1);
            const hw = cfg.hw_accel !== false;
            const eff = cfg.efficiency_mode !== false;
            const trim = cfg.auto_trim_ram !== false;
            const zeroFx = !!cfg.enforce_perf;
            const adOn = cfg.adblock !== false;
            const extCount = countHeavyExtensions(cfg);
            const chromeEnabled = cfg.chrome_extensions_enabled !== false
                ? (Array.isArray(chromeExtensions) ? chromeExtensions.filter((e) => e && e.enabled).length : 0)
                : 0;

            const baseMin = hw ? 105 : 90;
            const baseMax = hw ? 145 : 125;
            const perTabMin = eff ? 22 : 42;
            const perTabMax = eff ? 36 : 68;
            const extOver = extCount * 14;
            const adPen = adOn ? 0 : 35;
            const trimBonus = trim ? 0.90 : 1.0;
            const fxBonus = zeroFx ? 0.92 : 1.0;

            const minMb = Math.round((baseMin + slots * perTabMin + extOver + adPen) * trimBonus * fxBonus + chromeEnabled * 18);
            const maxMb = Math.max(minMb + 20, Math.round((baseMax + slots * perTabMax + extOver * 1.6 + adPen * 1.8) * trimBonus * fxBonus + chromeEnabled * 32));
            return { minMb, maxMb, extCount, chromeEnabled };
        }

        function applyPerfPresetClient(preset) {
            config.perf_preset = preset;
            if (preset === 'ultra_low') {
                config.tab_cache_mode = 'minimal';
                config.efficiency_mode = true;
                config.auto_trim_ram = true;
                config.tab_sleep_minutes = 5;
                config.enforce_perf = true;
                config.reduce_animations = true;
                config.chrome_extensions_enabled = false;
                config.ext_side_panel = false;
                config.ext_reader_mode = false;
                config.ext_yt_ad_skipper = false;
                config.ext_gh_harmonizer = false;
                config.ext_media_booster = false;
            } else if (preset === 'low') {
                config.tab_cache_mode = 'balanced';
                config.efficiency_mode = true;
                config.auto_trim_ram = true;
                config.tab_sleep_minutes = 15;
                config.enforce_perf = false;
                config.reduce_animations = false;
                config.chrome_extensions_enabled = true;
            } else if (preset === 'medium') {
                config.tab_cache_mode = 'medium';
                config.efficiency_mode = true;
                config.auto_trim_ram = false;
                config.tab_sleep_minutes = 30;
                config.enforce_perf = false;
                config.reduce_animations = false;
                config.chrome_extensions_enabled = true;
            } else if (preset === 'high') {
                config.tab_cache_mode = 'smooth';
                config.efficiency_mode = false;
                config.auto_trim_ram = false;
                config.tab_sleep_minutes = 0;
                config.enforce_perf = false;
                config.reduce_animations = false;
                config.chrome_extensions_enabled = true;
            }
        }

        function renderLivePerfTelemetry(stats) {
            const zh = isZh();
            const totEl = document.getElementById('perfLiveTotal');
            const subEl = document.getElementById('perfLiveBreakdown');
            if (!totEl || !subEl || !stats) return;
            const total = stats.total_mb !== undefined ? Number(stats.total_mb) : Number(stats.host_mb || 0);
            if (!total || total <= 0) {
                totEl.textContent = zh ? '轻量WebView' : 'Mobile WebView';
                subEl.textContent = (stats.live_tabs !== undefined && stats.total_tabs !== undefined)
                    ? (zh ? `当前活动缓存标签：${stats.live_tabs} / ${stats.total_tabs}` : `Live cached tabs: ${stats.live_tabs} / ${stats.total_tabs}`)
                    : (zh ? '系统统一管理移动端内存池。' : 'Managed by system WebView pool.');
                return;
            }
            totEl.textContent = `${Math.round(total)} MB`;
            const host = Math.round(Number(stats.host_mb || 0));
            const wv = Math.round(Number(stats.webview_mb || 0));
            const procs = Number(stats.process_count || 1);
            const winTxt = stats.window_count > 1
                ? (zh ? ` · ${stats.window_count} 窗口` : ` · ${stats.window_count} wins`)
                : '';
            const tabsTxt = (stats.live_tabs !== undefined && stats.total_tabs !== undefined)
                ? (zh ? ` · 活跃标签 ${stats.live_tabs}/${stats.total_tabs}` : ` · Tabs ${stats.live_tabs}/${stats.total_tabs}`)
                : '';
            const isMob = document.documentElement.dataset.fnxPlatform === 'mobile';
            subEl.textContent = isMob
                ? (zh
                    ? `应用进程内存 ${host} MB${tabsTxt}`
                    : `App process memory ${host} MB${tabsTxt}`)
                : (zh
                    ? `主程序 ${host} MB + 网页多进程 ${wv} MB（共 ${procs} 个进程${winTxt}${tabsTxt}）`
                    : `Host ${host} MB + WebView2 renderers ${wv} MB (${procs} processes${winTxt}${tabsTxt})`);
        }

        window.__fynexo_on_settings_perf__ = renderLivePerfTelemetry;

        function syncPerformanceSection() {
            const zh = isZh();
            const preset = String(config.perf_preset || 'low').toLowerCase();
            const est = estimateConfigRam(config);

            const estKicker = document.getElementById('lblPerfEstKicker');
            const liveKicker = document.getElementById('lblPerfLiveKicker');
            const modeBadge = document.getElementById('perfModeBadge');
            const estRange = document.getElementById('perfEstRange');
            const estFill = document.getElementById('perfEstFill');
            const estDetail = document.getElementById('perfEstDetail');
            const lblPre = document.getElementById('lblPerfPresets');
            const hintPre = document.getElementById('hintPerfPresets');
            const grpMem = document.getElementById('grpPerfMem');
            const grpGpu = document.getElementById('grpPerfGpu');
            const grpMod = document.getElementById('grpPerfModules');
            const btnRef = document.getElementById('btnPerfRefreshRam');
            const btnFl = document.getElementById('btnPerfFlushRam');

            if (estKicker) estKicker.textContent = zh ? '当前配置预计日常 RAM 占用' : 'Estimated Typical RAM Footprint';
            if (liveKicker) liveKicker.textContent = zh ? '当前实际多进程内存监测' : 'Live Multi-Process Memory';
            if (btnRef) btnRef.textContent = zh ? '刷新读数' : 'Refresh RAM';
            if (btnFl) btnFl.textContent = zh ? '立即释放内存' : 'Flush idle RAM';
            if (lblPre) lblPre.textContent = zh ? '性能与功耗预设档位（像游戏一样一键选择）' : 'Performance Quality Preset';
            if (hintPre) hintPre.textContent = zh ? '新手推荐选「低（Edge 能效）」，日常流畅且把消耗压到极限' : '1-click tuning for beginners — like game graphics presets';
            if (grpMem) grpMem.textContent = zh ? '内存与标签页休眠调度' : 'Memory & Sleeping Tabs';
            if (grpGpu) grpGpu.textContent = zh ? '渲染特效与显卡硬件' : 'Rendering & Hardware';
            if (grpMod) grpMod.textContent = zh ? '其他影响内存的功能模块' : 'Features Affecting Memory';

            if (estRange) estRange.textContent = `~${est.minMb} – ${est.maxMb} MB`;
            const mid = (est.minMb + est.maxMb) / 2;
            const pct = Math.max(12, Math.min(98, Math.round((mid / 680) * 100)));
            if (estFill) {
                estFill.style.width = `${pct}%`;
                estFill.style.background = mid < 240
                    ? 'linear-gradient(90deg, #10B981, #34D399)'
                    : (mid < 420 ? 'linear-gradient(90deg, #38BDF8, #F59E0B)' : 'linear-gradient(90deg, #F59E0B, #FB7185)');
            }
            if (modeBadge) {
                const badgeMap = {
                    ultra_low: zh ? '极低功耗' : 'Ultra Low',
                    low: zh ? '低 · Edge 推荐' : 'Low · Edge Eco',
                    medium: zh ? '一般均衡' : 'Medium',
                    high: zh ? '高流畅度' : 'High Smooth',
                    custom: zh ? '自定义调校' : 'Custom Mix'
                };
                modeBadge.textContent = badgeMap[preset] || badgeMap.low;
            }
            if (estDetail) {
                const chromeBaseline = 560;
                const savedPct = Math.max(0, Math.round(((chromeBaseline - mid) / chromeBaseline) * 100));
                const slots = cacheSlotLimitFor(config.tab_cache_mode);
                const chromeTxt = est.chromeEnabled > 0
                    ? (zh ? ` + ${est.chromeEnabled} 个 Chrome 扩展` : ` + ${est.chromeEnabled} Chrome ext`)
                    : '';
                estDetail.textContent = zh
                    ? `包含多进程内核 + 最多 ${slots} 个后台热标签（已开 ${est.extCount} 个重模块${chromeTxt}）${savedPct > 10 ? ` · 相比常规多开约省 ${savedPct}% RAM` : ''}`
                    : `Includes WebView2 multi-process + up to ${slots} live tab slots (${est.extCount} heavy ext${chromeTxt})${savedPct > 10 ? ` · ~${savedPct}% lighter than unthrottled Chrome` : ''}`;
            }

            document.querySelectorAll('#perfPresetGrid .perf-preset-card').forEach((card) => {
                const p = card.dataset.preset;
                const def = PERF_PRESET_DEFS[p];
                card.classList.toggle('active', p === preset);
                if (def) {
                    const t = card.querySelector('.perf-preset-title');
                    const g = card.querySelector('.perf-preset-tag');
                    const r = card.querySelector('.perf-preset-ram');
                    const d = card.querySelector('.perf-preset-desc');
                    if (t) t.textContent = zh ? def.titleZh : def.titleEn;
                    if (g) g.textContent = zh ? def.tagZh : def.tagEn;
                    if (r) r.textContent = zh ? def.ramZh : def.ramEn;
                    if (d) d.textContent = zh ? def.descZh : def.descEn;
                }
            });

            const customNote = document.getElementById('perfCustomNote');
            const customNoteTxt = document.getElementById('perfCustomNoteText');
            if (customNote) customNote.classList.toggle('visible', preset === 'custom');
            if (customNoteTxt) {
                customNoteTxt.textContent = zh
                    ? '当前为「自定义调校」：你已手动微调下方单项开关；点击上方任意预设卡片可随时一键归位。'
                    : 'Custom mix active — you tweaked individual controls below. Click any preset card above to snap back.';
            }

            const effOn = config.efficiency_mode !== false;
            setSwitchState('btnEfficiencyToggle', effOn);
            setSwitchState('btnAutoTrimToggle', config.auto_trim_ram !== false);
            setSwitchState('btnReduceAnimToggle', !!config.reduce_animations);
            setSwitchState('btnHwAccelToggle', config.hw_accel !== false);
            setSwitchState('btnPerfAdblockToggle', config.adblock !== false);
            setSwitchState('btnChromeExtEngineToggle', config.chrome_extensions_enabled !== false);

            const curCm = String(config.tab_cache_mode || 'balanced').toLowerCase();
            document.querySelectorAll('#perfCacheModeGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.cm === curCm);
            });

            const sleepSel = document.getElementById('selTabSleepMinutes');
            if (sleepSel) {
                const curSleep = String(config.tab_sleep_minutes !== undefined ? config.tab_sleep_minutes : 15);
                if ([...sleepSel.options].some((o) => o.value === curSleep)) sleepSel.value = curSleep;
                const optMapZh = { '5': '5 分钟后休眠', '15': '15 分钟后休眠 (推荐)', '30': '30 分钟后休眠', '60': '60 分钟后休眠', '0': '永不自动休眠' };
                const optMapEn = { '5': 'After 5 minutes', '15': 'After 15 minutes (Default)', '30': 'After 30 minutes', '60': 'After 60 minutes', '0': 'Never sleep' };
                Array.from(sleepSel.options).forEach((o) => {
                    o.textContent = zh ? (optMapZh[o.value] || o.value) : (optMapEn[o.value] || o.value);
                });
            }

            const setTag = (id, zhTxt, enTxt, on) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.textContent = zh ? zhTxt : enTxt;
                el.classList.toggle('on', !!on);
            };
            setTag('tagEffRam', effOn ? '可省 ~25–35% 后台 RAM' : '未压缩后台内存', effOn ? 'Saves ~25–35% BG RAM' : 'Unthrottled BG RAM', effOn);
            setTag('tagCacheRam', `${cacheSlotLimitFor(curCm)} 个标签 (每页 +~30 MB)`, `${cacheSlotLimitFor(curCm)} tabs (+~30 MB each)`, cacheSlotLimitFor(curCm) <= 3);
            const slVal = Number(config.tab_sleep_minutes !== undefined ? config.tab_sleep_minutes : 15);
            setTag('tagSleepRam', slVal > 0 ? `${slVal}m 自动休眠回收` : '休眠已关闭', slVal > 0 ? `${slVal}m auto-reclaim` : 'Sleep disabled', slVal > 0);
            setTag('tagTrimRam', config.auto_trim_ram !== false ? '约降 ~10% 工作集' : '不自动整理', config.auto_trim_ram !== false ? '~10% lighter host' : 'Manual only', config.auto_trim_ram !== false);
            setTag('tagZeroFxRam', config.enforce_perf ? '已开启 · 仅精简内置界面' : '完整界面特效', config.enforce_perf ? 'Active · UI only' : 'Full UI FX', !!config.enforce_perf);
            setTag('tagAnimRam', config.reduce_animations ? '动画已精简' : '完整流畅动效', config.reduce_animations ? 'Reduced motion' : 'Full transitions', !!config.reduce_animations);
            setTag('tagHwRam', config.hw_accel !== false ? 'GPU 加速中 · 改后重启' : '低显存软件模式 · 改后重启', config.hw_accel !== false ? 'GPU On · Restart on change' : 'Low VRAM · Restart on change', config.hw_accel !== false);
            setTag('tagPerfAdblockRam', config.adblock !== false ? '已省 ~35–75 MB 广告' : '未拦截广告 (+~50 MB)', config.adblock !== false ? 'Saves ~35–75 MB' : '+~50 MB ad scripts', config.adblock !== false);
            setTag('tagPerfExtRam', est.extCount > 0 ? `已开 ${est.extCount} 个 (+~${est.extCount * 18} MB)` : '全部关闭 · 0 MB', est.extCount > 0 ? `${est.extCount} active (+~${est.extCount * 18} MB)` : '0 MB when off', est.extCount === 0);
            const ceOn = config.chrome_extensions_enabled !== false;
            const ceNeedRestart = ceOn !== chromeExtEngineActive ? (zh ? ' · 改后重启' : ' · Restart') : '';
            setTag(
                'tagChromeExtRam',
                ceOn ? `已启用 ${est.chromeEnabled} 个扩展 (+~${est.chromeEnabled * 25} MB)${ceNeedRestart}` : `引擎关闭 · 0 MB${ceNeedRestart}`,
                ceOn ? `${est.chromeEnabled} active (+~${est.chromeEnabled * 25} MB)${ceNeedRestart}` : `Engine off · 0 MB${ceNeedRestart}`,
                !ceOn || est.chromeEnabled === 0
            );

            const hintExt = document.getElementById('hintPerfExtSummary');
            if (hintExt) {
                hintExt.textContent = zh
                    ? (est.extCount > 0 ? `当前开启了 ${est.extCount} 个耗能内建模块（分屏/阅读/视频跳广告等），平时不用建议关掉。` : '所有高耗能内建扩展均已关闭，处于零内存占用状态。')
                    : (est.extCount > 0 ? `${est.extCount} optional module(s) active; disable unused ones to save per-tab RAM.` : 'All heavy optional modules are off (0 extra RAM).');
            }
            const btnDisExt = document.getElementById('btnPerfDisableHeavyExt');
            const btnManExt = document.getElementById('btnPerfManageExt');
            if (btnDisExt) {
                btnDisExt.textContent = zh ? '关闭重负载扩展' : 'Disable heavy';
                btnDisExt.disabled = est.extCount === 0;
            }
            if (btnManExt) btnManExt.textContent = zh ? '前往管理' : 'Manage';

            const isSingle = String(config.window_mode || 'multi').toLowerCase() === 'single';
            setTag('tagPerfWinRam', isSingle ? '单窗口更省内存' : '多窗口 (+80~150 MB/新窗)', isSingle ? 'Single window (leaner)' : '+80–150 MB / extra win', isSingle);
            const btnWin = document.getElementById('btnPerfToggleWinMode');
            if (btnWin) btnWin.textContent = isSingle ? (zh ? '单窗口' : 'Single-Window') : (zh ? '多窗口（默认）' : 'Multi-Window');
        }

        document.querySelectorAll('#perfPresetGrid .perf-preset-card').forEach((card) => {
            card.onclick = () => {
                const preset = card.dataset.preset;
                if (!preset) return;
                applyPerfPresetClient(preset);
                renderAllSections();
                const def = PERF_PRESET_DEFS[preset];
                const label = def ? (isZh() ? def.titleZh : def.titleEn) : preset;
                saveConfig(isZh() ? `已切换性能预设：${label}` : `Applied preset: ${label}`);
            };
        });
        const btnPerfRefresh = document.getElementById('btnPerfRefreshRam');
        if (btnPerfRefresh) {
            btnPerfRefresh.onclick = () => {
                sendIpc({ type: 'GET_RESOURCE_USAGE' });
                showToast(isZh() ? '正在刷新实时内存读数…' : 'Refreshing live RAM metrics...');
            };
        }
        const btnPerfFlush = document.getElementById('btnPerfFlushRam');
        if (btnPerfFlush) {
            btnPerfFlush.onclick = () => sendIpc({ type: 'FORCE_TRIM_MEMORY' });
        }
        document.getElementById('btnEfficiencyToggle').onclick = () => {
            config.efficiency_mode = !(config.efficiency_mode !== false);
            config.perf_preset = 'custom';
            syncFormControls();
            saveConfig(config.efficiency_mode
                ? (isZh() ? '已开启 Edge 能效后台压缩' : 'Efficiency Mode enabled')
                : (isZh() ? '已关闭后台内存压缩' : 'Efficiency Mode disabled'));
        };
        document.querySelectorAll('#perfCacheModeGroup .seg-btn').forEach((b) => {
            b.onclick = () => {
                config.tab_cache_mode = b.dataset.cm || 'balanced';
                config.perf_preset = 'custom';
                syncFormControls();
                saveConfig(isZh() ? `后台标签缓存上限已调整为 ${b.textContent}` : `Cached tab limit set to ${b.textContent}`);
            };
        });
        document.getElementById('selTabSleepMinutes').onchange = (e) => {
            config.tab_sleep_minutes = Math.max(0, Math.min(240, Number(e.target.value) || 0));
            config.perf_preset = 'custom';
            syncFormControls();
            saveConfig(config.tab_sleep_minutes > 0
                ? (isZh() ? `闲置 ${config.tab_sleep_minutes} 分钟后自动休眠标签` : `Auto-sleep set to ${config.tab_sleep_minutes}m`)
                : (isZh() ? '已关闭标签自动休眠' : 'Tab auto-sleep disabled'));
        };
        document.getElementById('btnAutoTrimToggle').onclick = () => {
            config.auto_trim_ram = !(config.auto_trim_ram !== false);
            config.perf_preset = 'custom';
            syncFormControls();
            saveConfig(config.auto_trim_ram
                ? (isZh() ? '已开启自动工作集整理' : 'Auto working-set trim enabled')
                : (isZh() ? '已关闭自动工作集整理' : 'Auto working-set trim disabled'));
        };
        document.getElementById('btnPerfToggle').onclick = () => {
            config.enforce_perf = !config.enforce_perf;
            config.perf_preset = 'custom';
            syncFormControls();
            saveConfig(config.enforce_perf
                ? (isZh() ? '已开启 Zero-FX 渲染过滤' : 'Zero-FX filter enabled')
                : (isZh() ? '已关闭 Zero-FX（恢复原网页特效）' : 'Zero-FX filter disabled'));
        };
        document.getElementById('btnReduceAnimToggle').onclick = () => {
            config.reduce_animations = !config.reduce_animations;
            config.perf_preset = 'custom';
            if (!config.reduce_animations && Number(ensureTokens().animation_speed) === 0) {
                ensureTokens().animation_speed = 1.0;
                sendIpc({ type: 'SAVE_STYLES', styles: styles });
            }
            syncFormControls();
            saveConfig(config.reduce_animations
                ? (isZh() ? '已减弱界面与网页动画' : 'Reduced animations enabled')
                : (isZh() ? '已恢复完整动画效果' : 'Full animations restored'));
        };
        document.getElementById('btnHwAccelToggle').onclick = () => {
            config.hw_accel = !(config.hw_accel !== false);
            syncFormControls();
            saveConfig(isZh()
                ? (config.hw_accel ? 'GPU 硬件加速已开启（重启浏览器后生效）' : 'GPU 硬件加速已关闭（重启浏览器后生效）')
                : (config.hw_accel ? 'Hardware acceleration enabled (restart to apply)' : 'Hardware acceleration disabled (restart to apply)'));
        };
        document.getElementById('btnPerfAdblockToggle').onclick = () => {
            config.adblock = !(config.adblock !== false);
            syncFormControls();
            saveConfig(config.adblock
                ? (isZh() ? '已开启网络广告与追踪拦截' : 'Network adblock enabled')
                : (isZh() ? '已暂停网络广告拦截' : 'Network adblock paused'));
        };
        document.getElementById('btnPerfDisableHeavyExt').onclick = () => {
            config.ext_side_panel = false;
            config.ext_reader_mode = false;
            config.ext_yt_ad_skipper = false;
            config.ext_gh_harmonizer = false;
            config.ext_media_booster = false;
            renderAllSections();
            saveConfig(isZh() ? '已一键关闭所有高耗内建扩展' : 'Disabled all heavy built-in modules');
        };
        document.getElementById('btnPerfManageExt').onclick = () => {
            switchSettingsView('sec-extensions', true);
        };
        const btnCeEngine = document.getElementById('btnChromeExtEngineToggle');
        if (btnCeEngine) {
            btnCeEngine.onclick = () => {
                config.chrome_extensions_enabled = !(config.chrome_extensions_enabled !== false);
                config.perf_preset = 'custom';
                syncFormControls();
                renderChromeExtensionsPane();
                saveConfig(config.chrome_extensions_enabled
                    ? (isZh() ? '已开启 Chrome 原生扩展引擎（重启后生效）' : 'Chrome extension engine enabled (restart to apply)')
                    : (isZh() ? '已关闭 Chrome 原生扩展引擎（重启后零内存占用）' : 'Chrome extension engine disabled (restart for 0 MB)'));
            };
        }
        const btnInstStore = document.getElementById('btnInstallChromeStore');
        const inpStoreUrl = document.getElementById('inputChromeStoreUrl');
        if (btnInstStore && inpStoreUrl) {
            const doStoreInst = () => {
                const raw = inpStoreUrl.value.trim();
                if (!raw) return showToast(isZh() ? '请粘贴 Chrome/Edge 商店链接或 32 位 ID' : 'Enter store URL or 32-char extension ID');
                sendIpc({ type: 'INSTALL_CHROME_EXT_STORE', input: raw });
            };
            btnInstStore.onclick = doStoreInst;
            inpStoreUrl.onkeydown = (ev) => {
                if (ev.key === 'Enter') { ev.preventDefault(); doStoreInst(); }
            };
        }
        const btnOpenWebStore = document.getElementById('btnOpenChromeWebStore');
        if (btnOpenWebStore) {
            btnOpenWebStore.onclick = () => sendIpc({ type: 'NEW_TAB', url: 'https://chromewebstore.google.com/' });
        }
        const inpFileCrx = document.getElementById('fileImportCrx');
        const btnImpCrx = document.getElementById('btnImportCrx');
        if (btnImpCrx && inpFileCrx) {
            btnImpCrx.onclick = () => inpFileCrx.click();
            inpFileCrx.addEventListener('change', (ev) => {
                const file = ev.target.files && ev.target.files[0];
                if (!file) return;
                if (file.size > 48 * 1024 * 1024) {
                    showToast(isZh() ? '扩展文件超过 48 MB 上限' : 'Extension archive exceeds 48 MB limit');
                    ev.target.value = '';
                    return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                    const buf = new Uint8Array(reader.result || new ArrayBuffer(0));
                    const b64 = bytesToBase64Chunked(buf);
                    sendIpc({ type: 'INSTALL_CHROME_EXT_FILE', filename: file.name || 'extension.crx', base64: b64 });
                };
                reader.readAsArrayBuffer(file);
                ev.target.value = '';
            });
        }
        const btnInstDir = document.getElementById('btnInstallChromeDir');
        const inpExtDir = document.getElementById('inputChromeExtDir');
        if (btnInstDir && inpExtDir) {
            btnInstDir.onclick = () => {
                const p = inpExtDir.value.trim();
                if (!p) return showToast(isZh() ? '请输入已解压扩展文件夹路径' : 'Enter unpacked extension folder path');
                sendIpc({ type: 'INSTALL_CHROME_EXT_DIR', path: p });
            };
        }
        const btnOpenCeDir = document.getElementById('btnOpenChromeExtDir');
        if (btnOpenCeDir) {
            btnOpenCeDir.onclick = () => sendIpc({ type: 'OPEN_CHROME_EXT_DIR' });
        }
        document.getElementById('btnPerfToggleWinMode').onclick = () => {
            config.window_mode = String(config.window_mode || 'multi').toLowerCase() === 'single' ? 'multi' : 'single';
            syncFormControls();
            saveConfig(config.window_mode === 'single'
                ? (isZh() ? '已切换为单窗口模式' : 'Switched to Single-Window mode')
                : (isZh() ? '已切换为多窗口模式（默认）' : 'Switched to Multi-Window mode'));
        };
        const btnConfirmCloseToggle = document.getElementById('btnConfirmCloseToggle');
        if (btnConfirmCloseToggle) {
            btnConfirmCloseToggle.onclick = () => {
                config.confirm_window_close = !(config.confirm_window_close !== false);
                syncFormControls();
                saveConfig(config.confirm_window_close
                    ? (isZh() ? '已开启关闭窗口防误触确认' : 'Window close confirmation enabled')
                    : (isZh() ? '已关闭窗口关闭确认（直接关闭）' : 'Window close confirmation disabled'));
            };
        }
        document.querySelectorAll('#devtoolsModeGroup .seg-btn').forEach((b) => {
            b.onclick = () => {
                config.devtools_mode = b.dataset.dtm === 'window' ? 'window' : 'docked';
                syncFormControls();
                saveConfig(config.devtools_mode === 'window'
                    ? (isZh() ? 'F12 已设为独立新窗口 (原生 DevTools)' : 'F12 set to separate native DevTools window')
                    : (isZh() ? 'F12 已设为当前窗口内嵌 (DevDrawer)' : 'F12 set to in-window DevDrawer'));
            };
        });
        document.getElementById('btnAllowPageEvalToggle').onclick = () => {
            config.allow_page_eval = !config.allow_page_eval;
            syncFormControls();
            saveConfig(config.allow_page_eval
                ? (isZh() ? '已立即开启控制台 JS 执行与原生 DevTools' : 'Console JS Eval & Native DevTools enabled live')
                : (isZh() ? '已立即关闭控制台 JS 执行与原生 DevTools' : 'Console JS Eval & Native DevTools disabled'));
        };

        bindTwoClickConfirm('btnClearHistory', () => {
            sendIpc({ type: 'CLEAR_HISTORY' });
            historyEntries = [];
            historyCount = 0;
            renderHistoryTable();
            syncFormControls();
        });
        bindTwoClickConfirm('btnClearSiteData', () => { sendIpc({ type: 'CLEAR_SITE_DATA' }); });
        document.getElementById('btnOpenDataDir').onclick = () => sendIpc({ type: 'OPEN_DATA_DIR' });
        document.getElementById('btnOpenDownloadsDir').onclick = () => sendIpc({ type: 'OPEN_DOWNLOADS_DIR' });

        function syncCloudSyncControls() {
            const zh = isZh();
            const prov = ['webdav', 'gist'].includes(String(config.sync_provider || '').toLowerCase())
                ? String(config.sync_provider).toLowerCase()
                : 'off';
            setPlainRowI18n(document.getElementById('lblCloudSync'), '云端同步 (WebDAV / GitHub Gist)', 'Cloud Sync (WebDAV / GitHub Gist)');
            setPlainRowI18n(
                document.getElementById('hintCloudSync'),
                '通过自己的 WebDAV 服务器（如坚果云 / Nextcloud）或私有 GitHub Gist 同步书签、自定义主题、脚本规则与偏好设置。',
                'Sync bookmarks, custom themes, site rules, and preferences via your WebDAV server or private GitHub Gist.'
            );
            const btnOff = document.getElementById('btnSyncProvOff');
            if (btnOff) btnOff.textContent = zh ? '关闭' : 'Off';
            document.querySelectorAll('#syncProviderGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.sp === prov);
            });
            const wrap = document.getElementById('syncFieldsWrap');
            if (wrap) wrap.style.display = prov === 'off' ? 'none' : 'flex';
            const userField = document.getElementById('syncUserField');
            if (userField) userField.style.display = prov === 'webdav' ? 'flex' : 'none';
            const lblUrl = document.getElementById('lblSyncUrl');
            const inpUrl = document.getElementById('inputSyncUrl');
            if (lblUrl) {
                lblUrl.textContent = prov === 'gist'
                    ? (zh ? 'GitHub Gist ID（留空将在首次上传时自动创建私有 Gist）' : 'GitHub Gist ID (leave blank to auto-create private Gist)')
                    : (zh ? 'WebDAV 文件地址 (HTTPS)' : 'WebDAV File URL (HTTPS)');
            }
            if (inpUrl) {
                inpUrl.placeholder = prov === 'gist'
                    ? (zh ? '输入已有 Gist ID，或留空自动创建' : 'Existing Gist ID, or leave blank')
                    : 'https://dav.example.com/fynexo-sync.json';
                setInputIfNotFocused(inpUrl, config.sync_url || '');
            }
            const lblUser = document.getElementById('lblSyncUser');
            if (lblUser) lblUser.textContent = zh ? 'WebDAV 用户名' : 'WebDAV Username';
            const inpUser = document.getElementById('inputSyncUser');
            if (inpUser) setInputIfNotFocused(inpUser, config.sync_username || '');
            const lblTok = document.getElementById('lblSyncToken');
            if (lblTok) {
                lblTok.textContent = prov === 'gist'
                    ? (zh ? 'GitHub Token (需 gist 权限)' : 'GitHub Personal Access Token (gist scope)')
                    : (zh ? '应用密码 / Token' : 'App Password / Token');
            }
            const inpTok = document.getElementById('inputSyncToken');
            if (inpTok) setInputIfNotFocused(inpTok, config.sync_token || '');
            const lblAuto = document.getElementById('lblSyncAuto');
            if (lblAuto) lblAuto.textContent = zh ? '启动与后台自动双向同步' : 'Auto background two-way sync';
            setSwitchState('btnSyncAutoToggle', !!config.sync_auto);
            const lblDev = document.getElementById('lblSyncDevice');
            if (lblDev) lblDev.textContent = zh ? '本机设备名称（用于跨端发送标签）' : 'Device name (for shared tabs)';
            const inpDev = document.getElementById('inputSyncDeviceName');
            if (inpDev) setInputIfNotFocused(inpDev, config.sync_device_name || '');
            const lblInt = document.getElementById('lblSyncInterval');
            if (lblInt) lblInt.textContent = zh ? '后台同步间隔与历史同步' : 'Sync interval & history';
            const selInt = document.getElementById('selSyncInterval');
            if (selInt) {
                const intOpts = [
                    ['5', zh ? '每 5 分钟' : 'Every 5 min'],
                    ['15', zh ? '每 15 分钟' : 'Every 15 min'],
                    ['30', zh ? '每 30 分钟' : 'Every 30 min'],
                    ['60', zh ? '每 60 分钟' : 'Every 60 min'],
                ];
                for (let i = 0; i < selInt.options.length; i++) {
                    const hit = intOpts.find(([v]) => v === selInt.options[i].value);
                    if (hit) selInt.options[i].textContent = hit[1];
                }
                selInt.value = String(config.sync_interval_minutes || 15);
            }
            const lblHist = document.getElementById('lblSyncHistory');
            if (lblHist) lblHist.textContent = zh ? '同步历史' : 'History';
            setSwitchState('btnSyncHistoryToggle', config.sync_history !== false);
            const lblSyncVault = document.getElementById('lblSyncVault');
            if (lblSyncVault) lblSyncVault.textContent = zh ? '密码库端到端加密同步 (PBKDF2)' : 'E2EE Password Vault sync';
            setSwitchState('btnSyncVaultToggle', !!config.sync_vault);
            const syncVaultPassField = document.getElementById('syncVaultPassField');
            if (syncVaultPassField) syncVaultPassField.style.display = config.sync_vault ? 'flex' : 'none';
            const lblVaultPass = document.getElementById('lblSyncVaultPass');
            if (lblVaultPass) lblVaultPass.textContent = zh ? '密码库同步主密码（至少 6 位，永不上传明文）' : 'Vault E2EE passphrase (min 6 chars, never uploaded)';
            const inpVaultPass = document.getElementById('inputSyncVaultPass');
            if (inpVaultPass) {
                inpVaultPass.placeholder = zh ? '各设备填写同一主密码以自动解密' : 'Use the same passphrase on all devices';
                setInputIfNotFocused(inpVaultPass, config.sync_vault_passphrase || '');
            }

            const bSave = document.getElementById('btnSyncSave');
            const bPull = document.getElementById('btnSyncPull');
            const bPush = document.getElementById('btnSyncPush');
            const bNow = document.getElementById('btnSyncNow');
            if (bSave) bSave.textContent = zh ? '保存配置' : 'Save';
            if (bPull) bPull.textContent = zh ? '拉取 (Pull)' : 'Pull';
            if (bPush) bPush.textContent = zh ? '上传 (Push)' : 'Push';
            if (bNow) bNow.textContent = zh ? '立即双向同步' : 'Sync now';

            const statusEl = document.getElementById('syncStatusMeta');
            if (statusEl) {
                const ts = Number(config.sync_last_at) || 0;
                statusEl.textContent = ts > 0
                    ? (zh ? '上次同步：' : 'Last synced: ') + new Date(ts * 1000).toLocaleString()
                    : (zh ? '尚未同步' : 'Not synced yet');
            }
            renderSharedTabsList();
        }
        function renderSharedTabsList() {
            const zh = isZh();
            const lbl = document.getElementById('lblSharedTabs');
            if (lbl) lbl.textContent = zh ? '跨端共享标签（从手机 / 其他电脑发送）' : 'Shared tabs across devices';
            const box = document.getElementById('sharedTabsList');
            if (!box) return;
            box.textContent = '';
            const list = Array.isArray(sharedTabs) ? sharedTabs : [];
            if (!list.length) {
                const empty = document.createElement('div');
                empty.className = 'rc-empty';
                empty.textContent = zh
                    ? '暂无跨端共享标签。在任意网页右键或标签右键点击「发送到其他设备」即可推送。'
                    : 'No shared tabs yet. Right-click any tab or page and choose "Send tab to devices".';
                box.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            list.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'rc-row';
                row.style.gap = '10px';
                const mid = document.createElement('div');
                mid.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;';
                const tEl = document.createElement('div');
                tEl.style.cssText = 'font-size:12.5px;font-weight:500;color:var(--fnx-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                tEl.textContent = item.title || item.url;
                const uEl = document.createElement('div');
                uEl.className = 'mono';
                uEl.style.cssText = 'font-size:11px;color:var(--fnx-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                const from = item.from_device ? (item.from_device + ' · ') : '';
                uEl.textContent = from + item.url;
                mid.append(tEl, uEl);

                const openBtn = document.createElement('button');
                openBtn.type = 'button';
                openBtn.className = 'action-btn compact';
                openBtn.textContent = zh ? '打开' : 'Open';
                openBtn.onclick = () => sendIpc({ type: 'OPEN_SHARED_TAB', id: item.id, url: item.url, dismiss: false });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'rc-del';
                delBtn.textContent = '×';
                delBtn.onclick = () => sendIpc({ type: 'DISMISS_SHARED_TAB', id: item.id });

                row.append(mid, openBtn, delBtn);
                frag.appendChild(row);
            });
            box.appendChild(frag);
        }
        function commitCloudSyncInputs(silent) {
            const inpUrl = document.getElementById('inputSyncUrl');
            const inpUser = document.getElementById('inputSyncUser');
            const inpTok = document.getElementById('inputSyncToken');
            const inpDev = document.getElementById('inputSyncDeviceName');
            const selInt = document.getElementById('selSyncInterval');
            const inpVaultPass = document.getElementById('inputSyncVaultPass');
            if (inpUrl) config.sync_url = inpUrl.value.trim();
            if (inpUser) config.sync_username = inpUser.value.trim();
            if (inpTok) config.sync_token = inpTok.value.trim();
            if (inpDev) config.sync_device_name = inpDev.value.trim();
            if (selInt) config.sync_interval_minutes = Number(selInt.value) || 15;
            if (inpVaultPass) config.sync_vault_passphrase = inpVaultPass.value.trim();
            saveConfig(silent ? '' : (isZh() ? '已保存云同步配置' : 'Cloud sync settings saved'));
        }
        document.querySelectorAll('#syncProviderGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                commitCloudSyncInputs(true);
                config.sync_provider = btn.dataset.sp || 'off';
                syncCloudSyncControls();
                saveConfig(isZh() ? '已更新云同步模式' : 'Updated cloud sync provider');
            };
        });
        const btnSyncAutoEl = document.getElementById('btnSyncAutoToggle');
        if (btnSyncAutoEl) {
            btnSyncAutoEl.onclick = () => {
                commitCloudSyncInputs(true);
                config.sync_auto = !config.sync_auto;
                syncCloudSyncControls();
                saveConfig(config.sync_auto
                    ? (isZh() ? '已开启后台自动双向同步' : 'Auto background sync enabled')
                    : (isZh() ? '已关闭后台自动同步' : 'Auto background sync disabled'));
            };
        }
        const btnSyncHistEl = document.getElementById('btnSyncHistoryToggle');
        if (btnSyncHistEl) {
            btnSyncHistEl.onclick = () => {
                commitCloudSyncInputs(true);
                config.sync_history = !(config.sync_history !== false);
                syncCloudSyncControls();
                saveConfig();
            };
        }
        const btnSyncVaultEl = document.getElementById('btnSyncVaultToggle');
        if (btnSyncVaultEl) {
            btnSyncVaultEl.onclick = () => {
                commitCloudSyncInputs(true);
                config.sync_vault = !config.sync_vault;
                syncCloudSyncControls();
                const passLen = String(config.sync_vault_passphrase || '').trim().length;
                saveConfig(config.sync_vault
                    ? (passLen < 6
                        ? (isZh() ? '已开启密码库 E2EE 同步 — 注意：请先在下方设置至少 6 位主密码后再同步' : 'E2EE Vault sync enabled — set a 6+ char passphrase below before syncing')
                        : (isZh() ? '已开启密码库 E2EE 加密同步' : 'E2EE Vault sync enabled'))
                    : (isZh() ? '已关闭密码库云同步（仅本地保存）' : 'Cloud vault sync disabled (local only)'));
            };
        }
        const selSyncIntEl = document.getElementById('selSyncInterval');
        if (selSyncIntEl) {
            selSyncIntEl.onchange = () => {
                commitCloudSyncInputs(true);
                config.sync_interval_minutes = Number(selSyncIntEl.value) || 15;
                saveConfig();
            };
        }
        const btnSyncSaveEl = document.getElementById('btnSyncSave');
        if (btnSyncSaveEl) btnSyncSaveEl.onclick = () => commitCloudSyncInputs(false);
        const btnSyncPushEl = document.getElementById('btnSyncPush');
        if (btnSyncPushEl) {
            btnSyncPushEl.onclick = () => {
                commitCloudSyncInputs(true);
                sendIpc({ type: 'CLOUD_SYNC_PUSH' });
            };
        }
        const btnSyncPullEl = document.getElementById('btnSyncPull');
        if (btnSyncPullEl) {
            btnSyncPullEl.onclick = () => {
                commitCloudSyncInputs(true);
                sendIpc({ type: 'CLOUD_SYNC_PULL' });
            };
        }
        const btnSyncNowEl = document.getElementById('btnSyncNow');
        if (btnSyncNowEl) {
            btnSyncNowEl.onclick = () => {
                commitCloudSyncInputs(true);
                sendIpc({ type: 'CLOUD_SYNC_NOW' });
            };
        }

        const btnPwSaveEl = document.getElementById('btnPwAutosaveToggle');
        if (btnPwSaveEl) {
            btnPwSaveEl.onclick = () => {
                config.password_autosave = !(config.password_autosave !== false);
                syncFormControls();
                saveConfig(config.password_autosave
                    ? (isZh() ? '已开启密码自动保存' : 'Password autosave enabled')
                    : (isZh() ? '已关闭密码自动保存' : 'Password autosave disabled'));
            };
        }
        const btnGenFillEl = document.getElementById('btnGenAutofillToggle');
        if (btnGenFillEl) {
            btnGenFillEl.onclick = () => {
                config.general_autofill = !(config.general_autofill !== false);
                syncFormControls();
                saveConfig(config.general_autofill
                    ? (isZh() ? '已开启表单自动填充' : 'Form autofill enabled')
                    : (isZh() ? '已关闭表单自动填充' : 'Form autofill disabled'));
            };
        }
        const btnOpenCdEl = document.getElementById('btnOpenClearData');
        if (btnOpenCdEl) {
            btnOpenCdEl.onclick = () => sendIpc({ type: 'HUD_ACTION', action: 'open_clear_data' });
        }

        function syncProxyControls() {
            const zh = isZh();
            const pm = ['direct', 'custom'].includes(String(config.proxy_mode || '').toLowerCase())
                ? String(config.proxy_mode).toLowerCase()
                : 'system';
            setPlainRowI18n(document.getElementById('lblProxy'), '独立网络代理 (HTTP / SOCKS5)', 'Network Proxy (HTTP / SOCKS5)');
            setPlainRowI18n(
                document.getElementById('hintProxy'),
                '可选择跟随系统代理、直连网络，或为浏览器单独指定 HTTP / SOCKS5 代理端口（修改后重启 Fynexo 生效）。',
                'Route Fynexo traffic through system proxy, direct connection, or a custom HTTP / SOCKS5 proxy (applies on restart).'
            );
            const bSys = document.getElementById('btnProxySystem');
            const bDir = document.getElementById('btnProxyDirect');
            const bCus = document.getElementById('btnProxyCustom');
            if (bSys) bSys.textContent = zh ? '跟随系统' : 'System';
            if (bDir) bDir.textContent = zh ? '直连无代理' : 'Direct';
            if (bCus) bCus.textContent = zh ? '自定义代理' : 'Custom';
            document.querySelectorAll('#proxyModeGroup .seg-btn').forEach((b) => {
                b.classList.toggle('active', b.dataset.pm === pm);
            });
            const wrap = document.getElementById('proxyCustomWrap');
            if (wrap) wrap.style.display = pm === 'custom' ? 'flex' : 'none';
            const inp = document.getElementById('inputProxyServer');
            if (inp) {
                inp.placeholder = zh
                    ? '例如 http://127.0.0.1:7890 或 socks5://127.0.0.1:1080'
                    : 'http://127.0.0.1:7890 or socks5://127.0.0.1:1080';
                setInputIfNotFocused(inp, config.proxy_server || '');
            }
            const bSave = document.getElementById('btnSaveProxy');
            if (bSave) bSave.textContent = zh ? '保存代理' : 'Save proxy';
        }
        document.querySelectorAll('#proxyModeGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                config.proxy_mode = btn.dataset.pm || 'system';
                syncProxyControls();
                saveConfig(isZh() ? '代理模式已保存（重启浏览器后生效）' : 'Proxy mode saved (restart to apply)');
            };
        });
        const btnSaveProxyEl = document.getElementById('btnSaveProxy');
        const inpProxyEl = document.getElementById('inputProxyServer');
        const commitProxyServer = () => {
            const val = inpProxyEl ? inpProxyEl.value.trim() : '';
            if (config.proxy_mode === 'custom' && !val) {
                showToast(isZh() ? '请输入有效的代理服务器地址（如 http://127.0.0.1:7890）' : 'Enter a proxy address (e.g. http://127.0.0.1:7890)');
                return;
            }
            config.proxy_server = val;
            saveConfig(isZh() ? '代理地址已保存（重启浏览器后生效）' : 'Proxy server saved (restart to apply)');
        };
        if (btnSaveProxyEl) btnSaveProxyEl.onclick = commitProxyServer;
        if (inpProxyEl) {
            inpProxyEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    commitProxyServer();
                }
            });
        }

        const FONT_PRESET_VALS = [
            '',
            "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif",
            "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif",
            "'Noto Serif SC', 'Songti SC', Georgia, serif",
            "'JetBrains Mono', Consolas, monospace"
        ];
        function syncPageTypographyControls() {
            const zh = isZh();
            setPlainRowI18n(document.getElementById('lblPageFont'), '网页自定义字体与最小字号', 'Web page font & minimum size');
            setPlainRowI18n(
                document.getElementById('hintPageFont'),
                '统一替换外网正文默认字体，或限制网页最小字号防止文字过小（自动保留代码块等宽字体）。',
                'Override site body font family or enforce a readable minimum font size (preserves code blocks).'
            );
            const selFont = document.getElementById('selPageFontPreset');
            const inpFont = document.getElementById('inputCustomPageFont');
            const selMin = document.getElementById('selMinFontSize');
            const curFont = String(config.page_font_family || '').trim();
            if (selFont) {
                const opts = selFont.options;
                if (opts.length >= 6) {
                    opts[0].textContent = zh ? '跟随网页默认' : 'Site default';
                    opts[1].textContent = zh ? '现代系统无衬线 (Sans)' : 'System Sans (Modern)';
                    opts[2].textContent = zh ? '清晰中文黑体 (雅黑 / 苹方)' : 'Clean CJK Sans';
                    opts[3].textContent = zh ? '阅读衬线体 (Serif)' : 'Reading Serif';
                    opts[4].textContent = zh ? '等宽字体 (Monospace)' : 'Monospace';
                    opts[5].textContent = zh ? '自定义字体名称…' : 'Custom font...';
                }
                const isPreset = FONT_PRESET_VALS.includes(curFont);
                selFont.value = isPreset ? curFont : '__custom__';
                if (inpFont) {
                    inpFont.style.display = isPreset ? 'none' : 'block';
                    setInputIfNotFocused(inpFont, curFont);
                }
            }
            if (selMin) {
                if (selMin.options.length > 0) {
                    selMin.options[0].textContent = zh ? '最小字号：关闭' : 'Min: Off';
                }
                const m = Number(config.min_font_size) || 0;
                selMin.value = String([0, 12, 13, 14, 15, 16, 18].includes(m) ? m : 0);
            }
        }
        const selPageFontEl = document.getElementById('selPageFontPreset');
        if (selPageFontEl) {
            selPageFontEl.onchange = () => {
                const v = selPageFontEl.value;
                const inp = document.getElementById('inputCustomPageFont');
                if (v === '__custom__') {
                    if (inp) { inp.style.display = 'block'; inp.focus(); }
                    return;
                }
                config.page_font_family = v;
                if (inp) inp.style.display = 'none';
                saveConfig(isZh() ? '已更新网页字体设置' : 'Updated web page font');
            };
        }
        const inpCustomFontEl = document.getElementById('inputCustomPageFont');
        if (inpCustomFontEl) {
            inpCustomFontEl.onchange = () => {
                config.page_font_family = inpCustomFontEl.value.trim();
                saveConfig(isZh() ? '已应用自定义网页字体' : 'Applied custom web page font');
            };
        }
        const selMinFsEl = document.getElementById('selMinFontSize');
        if (selMinFsEl) {
            selMinFsEl.onchange = () => {
                config.min_font_size = Number(selMinFsEl.value) || 0;
                saveConfig(isZh() ? '已更新网页最小字号' : 'Updated minimum font size');
            };
        }
        const btnParDlEl = document.getElementById('btnParallelDlToggle');
        if (btnParDlEl) {
            btnParDlEl.onclick = () => {
                config.parallel_downloads = !(config.parallel_downloads !== false);
                syncFormControls();
                saveConfig(config.parallel_downloads
                    ? (isZh() ? '已开启多线程分片下载加速' : 'Multi-threaded download accelerator enabled')
                    : (isZh() ? '已关闭多线程下载加速' : 'Multi-threaded download accelerator disabled'));
            };
        }
        const selDlThEl = document.getElementById('selDownloadThreads');
        if (selDlThEl) {
            selDlThEl.onchange = () => {
                config.download_threads = Number(selDlThEl.value) || 8;
                saveConfig(isZh() ? `已设置下载并发为 ${config.download_threads} 线程` : `Download concurrency set to ${config.download_threads} threads`);
            };
        }

        bindJsonFilePicker('btnImportAdblock', 'fileImportAdblock', 'IMPORT_ADBLOCK_JSON');
        document.getElementById('btnExportAdblock').onclick = () => sendIpc({ type: 'EXPORT_ADBLOCK' });
        document.getElementById('btnAdblockToggle').onclick = () => {
            config.adblock = !(config.adblock !== false);
            syncFormControls();
            saveConfig(config.adblock
                ? (isZh() ? '已开启网络广告与追踪拦截' : 'Network adblock enabled')
                : (isZh() ? '已暂停网络广告拦截' : 'Network adblock paused'));
        };
        const btnAdblockStrict = document.getElementById('btnAdblockStrictToggle');
        if (btnAdblockStrict) {
            btnAdblockStrict.onclick = () => {
                config.adblock_strict_third_party = !(config.adblock_strict_third_party !== false);
                syncFormControls();
                saveConfig(config.adblock_strict_third_party
                    ? (isZh() ? '已开启白名单放行模式（默认拦截未知第三方广告脚本）' : 'Allowlist-first adblock enabled')
                    : (isZh() ? '已切换为标准黑名单广告拦截模式' : 'Switched to standard blocklist mode'));
            };
        }
        const btnPopupBlocker = document.getElementById('btnPopupBlockerToggle');
        if (btnPopupBlocker) {
            btnPopupBlocker.onclick = () => {
                config.popup_blocker = !(config.popup_blocker !== false);
                syncFormControls();
                saveConfig(config.popup_blocker
                    ? (isZh() ? '已开启智能强制弹窗拦截' : 'Smart popup blocker enabled')
                    : (isZh() ? '已关闭强制弹窗拦截' : 'Popup blocker paused'));
            };
        }
        document.querySelectorAll('#contentFilterModeGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                const mode = btn.dataset.cfm || 'moderate';
                config.content_filter_mode = mode;
                syncFormControls();
                const zh = isZh();
                const label = mode === 'off'
                    ? (zh ? '完全不挡' : 'Unrestricted')
                    : mode === 'strict'
                        ? (zh ? '完全禁用（仅安全网站）' : 'Strict (Safe Sites Only)')
                        : (zh ? '显示少数（默认）' : 'Moderate (Verified Only)');
                saveConfig(zh ? `内容过滤已切换：${label}` : `Content filter set to ${label}`);
            };
        });
        function bindDomainAdder(btnId, inputId, fieldKey, placeholderZh, placeholderEn, toastZhFn, toastEnFn) {
            const btn = document.getElementById(btnId);
            const inp = document.getElementById(inputId);
            if (!btn || !inp) return;
            const addNow = () => {
                const zh = isZh();
                if (fieldKey === 'content_filter_allowlist' && shieldPinSet && !shieldPinUnlocked) {
                    showToast(zh ? 'Shield 保护锁已锁定，请先在上方输入 PIN 解锁' : 'Shield PIN is locked — unlock above first');
                    return;
                }
                const v = cleanDomainInput(inp.value);
                if (!v || !v.includes('.')) {
                    return showToast(zh ? placeholderZh : placeholderEn);
                }
                adblockCfg[fieldKey] = Array.isArray(adblockCfg[fieldKey]) ? adblockCfg[fieldKey] : [];
                if (!adblockCfg[fieldKey].includes(v)) adblockCfg[fieldKey].push(v);
                inp.value = '';
                renderAdblockDomainLists();
                sendIpc({ type: 'SAVE_ADBLOCK', adblock: adblockCfg });
                showToast(zh ? toastZhFn(v) : toastEnFn(v));
            };
            btn.onclick = addNow;
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    addNow();
                }
            });
        }
        bindDomainAdder(
            'btnAddBlockDomain', 'inputBlockDomain', 'custom_blocked_domains',
            '请输入有效域名（如 ads.example.com）', 'Enter a valid domain (e.g. ads.example.com)',
            (v) => `已屏蔽子资源域名：${v}`, (v) => `Blocked ${v}`
        );
        bindDomainAdder(
            'btnAddWhiteDomain', 'inputWhiteDomain', 'whitelisted_domains',
            '请输入有效域名（如 example.org）', 'Enter a valid domain (e.g. example.org)',
            (v) => `已加入广告白名单：${v}`, (v) => `Added ${v} to adblock allowlist`
        );
        bindDomainAdder(
            'btnAddSiteBlacklist', 'inputSiteBlacklist', 'site_blacklist',
            '请输入要禁止访问的网址或域名', 'Enter a valid domain to blacklist',
            (v) => `已加入黑名单（完全禁止访问）：${v}`, (v) => `Blacklisted ${v}`
        );
        bindDomainAdder(
            'btnAddContentAllow', 'inputContentAllow', 'content_filter_allowlist',
            '请输入有效域名（如 site.example）', 'Enter a valid domain to allow',
            (v) => `已加入 18+ 内容过滤白名单：${v}`, (v) => `Added ${v} to content allowlist`
        );
        bindDomainAdder(
            'btnAddPopupAllow', 'inputPopupAllow', 'popup_allowed_domains',
            '请输入有效域名（如 portal.example.com）', 'Enter a valid domain to trust',
            (v) => `已信任弹窗权限：${v}`, (v) => `Popups trusted for ${v}`
        );

        bindJsonFilePicker('btnImportRules', 'fileImportRules', 'IMPORT_RULES_JSON');
        document.getElementById('btnExportRules').onclick = () => sendIpc({ type: 'EXPORT_RULES' });
        bindTwoClickConfirm('btnResetRules', () => sendIpc({ type: 'RESET_RULES' }));
        document.getElementById('btnNewRule').onclick = () => openRuleEditor(null);

        const btnImportUs = document.getElementById('btnImportUserscript');
        const inpImportUs = document.getElementById('fileImportUserscript');
        if (btnImportUs && inpImportUs) {
            btnImportUs.onclick = () => inpImportUs.click();
            inpImportUs.addEventListener('change', (e) => {
                const files = Array.from(e.target.files || []);
                if (files.length === 0) return;
                let remaining = files.length;
                let importedCount = 0;
                let disabledCount = 0;
                let lastName = '';

                files.forEach((file, idx) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const js = String(reader.result || '');
                        if (js.trim()) {
                            const zh = isZh();
                            const meta = parseUserscriptHeader(js);
                            const baseFileName = (file.name || 'script.user.js')
                                .replace(/\.user\.js$/i, '')
                                .replace(/\.js$/i, '')
                                .trim();
                            const nm = (meta && meta.name) ? meta.name : (baseFileName || 'Userscript');
                            const dom = (meta && meta.domain) ? meta.domain : '*';
                            const audit = auditExtensionPayload('', js, dom);
                            const grants = (meta && Array.isArray(meta.grants)) ? meta.grants : [];
                            const connects = (meta && Array.isArray(meta.connects)) ? meta.connects : [];
                            const matches = (meta && Array.isArray(meta.matches)) ? meta.matches.concat(meta.includes || []) : [];
                            const riskyGrants = grants.filter(g => /^(GM_xmlhttpRequest|GM\.xmlHttpRequest|unsafeWindow|GM_openInTab)$/i.test(g));

                            let shouldEnable = true;
                            if (riskyGrants.length > 0 || connects.length > 0 || audit.hasWarnings) {
                                const msgLines = [
                                    zh
                                        ? `即将导入 ScriptForge 用户脚本：「${nm}」`
                                        : `Importing ScriptForge userscript: "${nm}"`,
                                    `${zh ? '作用域 (@match / domain)' : 'Scope (@match / domain)'}: ${matches.length > 0 ? matches.slice(0, 3).join(', ') : dom}`,
                                    `${zh ? '申请权限 (@grant)' : 'Permissions (@grant)'}: ${grants.length > 0 ? grants.join(', ') : (zh ? '无特殊声明' : 'none declared')}`,
                                    `${zh ? '外连域名 (@connect)' : 'Network (@connect)'}: ${connects.length > 0 ? connects.join(', ') : (zh ? '未限制（跟随页面同域策略）' : 'unspecified')}`,
                                ];
                                if (audit.hasWarnings) {
                                    msgLines.push(`${zh ? '安全提示' : 'Security notice'}: ${audit.warnings.slice(0, 3).join('; ')}`);
                                }
                                msgLines.push(
                                    zh
                                        ? '点击「确定」确认信任并立即启用；点击「取消」将以停用状态导入供你先审查源码。'
                                        : 'Click OK to trust and enable now, or Cancel to import disabled for code review.'
                                );
                                shouldEnable = window.confirm(msgLines.join('\n\n'));
                            }

                            const slug = nm.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'userscript';
                            const id = `${slug}-${Date.now() % 10000}-${idx}`;
                            const entry = {
                                id: id,
                                name: nm,
                                domain: dom,
                                enabled: shouldEnable,
                                css: '',
                                js: js
                            };
                            if (meta && meta.version) entry.version = meta.version;
                            siteRules.push(entry);
                            importedCount += 1;
                            if (!shouldEnable) disabledCount += 1;
                            lastName = nm;
                        }
                        remaining -= 1;
                        if (remaining === 0) {
                            e.target.value = '';
                            if (importedCount > 0) {
                                renderSiteRulesList();
                                sendIpc({ type: 'SAVE_RULES', rules: siteRules });
                                if (disabledCount > 0) {
                                    showToast(isZh()
                                        ? `已导入 ${importedCount} 个脚本（其中 ${disabledCount} 个默认停用，请审查源码后启用）`
                                        : `Imported ${importedCount} scripts (${disabledCount} disabled pending review)`);
                                } else {
                                    showToast(importedCount === 1
                                        ? (isZh() ? `已导入 ScriptForge 脚本：${lastName}` : `Imported ScriptForge script: ${lastName}`)
                                        : (isZh() ? `已导入 ${importedCount} 个 ScriptForge 脚本` : `Imported ${importedCount} ScriptForge scripts`));
                                }
                            } else {
                                showToast(isZh() ? '所选文件内容为空' : 'Selected file was empty');
                            }
                        }
                    };
                    reader.onerror = () => {
                        remaining -= 1;
                        if (remaining === 0) e.target.value = '';
                    };
                    reader.readAsText(file, 'utf-8');
                });
            });
        }

        const btnInsertUsTpl = document.getElementById('btnInsertUserscriptTpl');
        if (btnInsertUsTpl) {
            btnInsertUsTpl.onclick = () => {
                const jsEl = document.getElementById('ruleJsInput');
                if (!jsEl) return;
                const existing = jsEl.value;
                if (/\/\/\s*==UserScript==/.test(existing)) {
                    showToast(isZh() ? '脚本中已包含油猴头部' : 'Userscript header already present');
                    return;
                }
                const nm = document.getElementById('ruleNameInput')?.value.trim() || 'My ScriptForge Script';
                const domRaw = document.getElementById('ruleDomainInput')?.value.trim() || '*';
                const header = buildUserscriptHeader(nm, domRaw, ['GM_addStyle', 'GM_getValue', 'GM_setValue', 'GM_registerMenuCommand', 'GM_notification']);

                if (existing.trim()) {
                    jsEl.value = `${header}\n\n${existing}`;
                } else {
                    jsEl.value = [
                        header,
                        '',
                        '(function () {',
                        "  'use strict';",
                        '',
                        '  GM_addStyle(',
                        "    '/* Optional custom CSS injected by ScriptForge */'",
                        '  );',
                        '',
                        "  const runs = Number(GM_getValue('runs', 0)) + 1;",
                        "  GM_setValue('runs', runs);",
                        '',
                        "  GM_registerMenuCommand('Show run count', () => {",
                        "    GM_notification({ title: GM_info.script.name, text: 'Runs on this script: ' + runs });",
                        '  });',
                        '})();',
                        ''
                    ].join('\n');
                }
                jsEl.focus();
            };
        }

        document.querySelectorAll('#ruleNoCodeBar [data-nocode]').forEach((chip) => {
            chip.onclick = () => {
                applyNoCodeBlockToInputs(chip.dataset.nocode, {
                    nameInput: document.getElementById('ruleNameInput'),
                    domainInput: document.getElementById('ruleDomainInput'),
                    cssInput: document.getElementById('ruleCssInput'),
                    jsInput: document.getElementById('ruleJsInput')
                });
            };
        });
        document.querySelectorAll('#pubNoCodeBar [data-pub-nocode]').forEach((chip) => {
            chip.onclick = () => {
                applyNoCodeBlockToInputs(chip.dataset.pubNocode, {
                    nameInput: document.getElementById('pubExtName'),
                    domainInput: document.getElementById('pubExtDomain'),
                    cssInput: document.getElementById('pubExtCss'),
                    jsInput: document.getElementById('pubExtJs'),
                    onChanged: updatePublishAuditPreview
                });
            };
        });

        const ruleJsEl = document.getElementById('ruleJsInput');
        if (ruleJsEl) {
            ruleJsEl.addEventListener('input', () => {
                autofillFromUserscript(ruleJsEl.value, {
                    nameEl: document.getElementById('ruleNameInput'),
                    domainEl: document.getElementById('ruleDomainInput')
                });
            });
        }

        document.getElementById('btnCancelRule').onclick = () => {
            document.getElementById('ruleEditorPanel').classList.remove('open');
            editingRuleId = null;
        };
        document.getElementById('btnSaveRule').onclick = () => {
            const css = document.getElementById('ruleCssInput').value;
            const js = document.getElementById('ruleJsInput').value;
            if (!css.trim() && !js.trim()) return showToast(isZh() ? '请填写至少一段 CSS 或 JS 代码' : 'Provide CSS or JS for this rule');

            const parsedMeta = parseUserscriptHeader(js);
            const nm = document.getElementById('ruleNameInput').value.trim() || (parsedMeta && parsedMeta.name) || 'Custom rule';
            const dom = document.getElementById('ruleDomainInput').value.trim() || (parsedMeta && parsedMeta.domain) || '*';

            const nextPatch = { name: nm, domain: dom, css: css, js: js };
            if (parsedMeta && parsedMeta.version) {
                nextPatch.version = parsedMeta.version;
            }

            if (editingRuleId) {
                const idx = siteRules.findIndex(r => r.id === editingRuleId);
                if (idx >= 0) {
                    siteRules[idx] = Object.assign({}, siteRules[idx], nextPatch);
                }
            } else {
                const id = nm.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '-' + (Date.now() % 10000);
                siteRules.push(Object.assign({ id: id, enabled: true }, nextPatch));
            }
            editingRuleId = null;
            document.getElementById('ruleEditorPanel').classList.remove('open');
            renderSiteRulesList();
            sendIpc({ type: 'SAVE_RULES', rules: siteRules });
            showToast(isZh() ? `已保存扩展规则：${nm}` : `Saved rule: ${nm}`);
        };

        bindJsonFilePicker('btnImportKeybinds', 'fileImportKeybinds', 'IMPORT_KEYBINDS_JSON');
        document.getElementById('btnExportKeybinds').onclick = () => sendIpc({ type: 'EXPORT_KEYBINDS' });
        bindTwoClickConfirm('btnResetKeybinds', () => sendIpc({ type: 'RESET_KEYBINDS' }));

        document.getElementById('qsDeskTopToggle').onclick = () => {
            styles.topbar = styles.topbar || {};
            styles.topbar.visible_on_desktop = styles.topbar.visible_on_desktop === false ? true : false;
            pushStyles(isZh()
                ? (styles.topbar.visible_on_desktop ? '已显示桌面顶部栏' : '已隐藏桌面顶部栏')
                : (styles.topbar.visible_on_desktop ? 'Desktop topbar shown' : 'Desktop topbar hidden'));
        };
        document.getElementById('qsTopbarLayout').onchange = (e) => {
            styles.topbar = styles.topbar || {};
            styles.topbar.layout = e.target.value;
            const zh = isZh();
            const msg = e.target.value === 'vertical'
                ? (zh ? '已切换为左侧竖排边栏' : 'Switched to left vertical sidebar')
                : e.target.value === 'deck'
                    ? (zh ? '已切换为经典双层顶栏' : 'Switched to 2-row layered deck')
                    : (zh ? '已切换为单行紧凑顶栏' : 'Switched to single-row compact bar');
            pushStyles(msg);
        };

        // Global UI Design Tokens & Full CSS Studio handlers
        const ensureTokens = () => {
            styles.tokens = Object.assign({
                font_sans: '',
                font_mono: '',
                font_size_scale: 1.0,
                radius_scale: 1.0,
                glass_blur: 0,
                surface_opacity: 100,
                window_controls_style: 'windows',
                incognito_accent: '#8b5cf6',
                chrome_css: '',
                pages_css: ''
            }, styles.tokens || {});
            return styles.tokens;
        };
        const qsUiFontSansPreset = document.getElementById('qsUiFontSansPreset');
        const qsUiFontSans = document.getElementById('qsUiFontSans');
        const qsUiFontMono = document.getElementById('qsUiFontMono');
        if (qsUiFontSansPreset) {
            qsUiFontSansPreset.onchange = (e) => {
                const v = e.target.value;
                if (v === '__custom__') {
                    if (qsUiFontSans) qsUiFontSans.focus();
                    return;
                }
                ensureTokens().font_sans = v;
                if (qsUiFontSans) qsUiFontSans.value = v;
                pushStyles(isZh() ? '已更新浏览器界面字体' : 'Browser UI font updated');
            };
        }
        if (qsUiFontSans) {
            qsUiFontSans.onchange = (e) => {
                ensureTokens().font_sans = e.target.value.trim();
                pushStyles(isZh() ? '已更新界面正文字体' : 'UI sans font updated');
            };
        }
        if (qsUiFontMono) {
            qsUiFontMono.onchange = (e) => {
                ensureTokens().font_mono = e.target.value.trim();
                pushStyles(isZh() ? '已更新界面等宽字体' : 'UI monospace font updated');
            };
        }
        const bindTokenRange = (id, lblId, key, fmt, msgZh, msgEn) => {
            const el = document.getElementById(id);
            const lbl = document.getElementById(lblId);
            if (!el) return;
            el.oninput = () => {
                const val = Number(el.value);
                ensureTokens()[key] = val;
                if (lbl) lbl.textContent = fmt(val);
                if (typeof applyGlobalDesignTokens === 'function') applyGlobalDesignTokens(styles);
            };
            el.onchange = () => {
                const val = Number(el.value);
                ensureTokens()[key] = val;
                pushStyles(isZh() ? msgZh : msgEn);
            };
        };
        bindTokenRange('qsRadiusScale', 'qsRadiusScaleVal', 'radius_scale', (v) => v.toFixed(1) + 'x', '已更新全局圆角比例', 'Global corner radius updated');
        bindTokenRange('qsFontScale', 'qsFontScaleVal', 'font_size_scale', (v) => Math.round(v * 100) + '%', '已更新界面字号缩放', 'Interface text scale updated');
        bindTokenRange('qsGlassBlur', 'qsGlassBlurVal', 'glass_blur', (v) => Math.round(v) + 'px', '已更新毛玻璃模糊强度', 'Glass blur updated');
        bindTokenRange('qsSurfaceOpacity', 'qsSurfaceOpacityVal', 'surface_opacity', (v) => Math.round(v) + '%', '已更新界面面板透明度', 'Surface opacity updated');

        document.querySelectorAll('#qsWinCtrlGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                ensureTokens().window_controls_style = btn.dataset.wctrl || 'windows';
                document.querySelectorAll('#qsWinCtrlGroup .seg-btn').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                pushStyles(isZh() ? '已切换窗口按钮风格' : 'Window controls style updated');
            };
        });
        document.querySelectorAll('#qsWinCtrlPosGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                ensureTokens().window_controls_position = btn.dataset.wpos || 'right';
                document.querySelectorAll('#qsWinCtrlPosGroup .seg-btn').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                pushStyles(isZh() ? '已切换窗口按钮方位' : 'Window controls position updated');
            };
        });
        document.querySelectorAll('#qsIconStyleGroup .seg-btn').forEach((btn) => {
            btn.onclick = () => {
                ensureTokens().icon_style = btn.dataset.istyle || 'regular';
                document.querySelectorAll('#qsIconStyleGroup .seg-btn').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                pushStyles(isZh() ? '已切换图标线条风格' : 'Icon stroke style updated');
            };
        });
        const qsBackdropSel = document.getElementById('qsBackdropSel');
        if (qsBackdropSel) {
            qsBackdropSel.onchange = (e) => {
                ensureTokens().window_backdrop = e.target.value || 'none';
                pushStyles(isZh() ? '已更新 Windows 11 窗口材质' : 'Window backdrop updated');
            };
        }
        const qsBrandName = document.getElementById('qsBrandName');
        if (qsBrandName) {
            qsBrandName.onchange = (e) => {
                ensureTokens().brand_name = e.target.value.trim();
                pushStyles(isZh() ? '已更新自定义品牌名称' : 'Custom brand name updated');
            };
        }
        const btnOpenFontsDir = document.getElementById('btnOpenFontsDir');
        if (btnOpenFontsDir) {
            btnOpenFontsDir.onclick = () => sendIpc({ type: 'OPEN_FONTS_DIR' });
        }
        const qsDockPos = document.getElementById('qsDockPos');
        if (qsDockPos) {
            qsDockPos.onchange = (e) => {
                styles.topbar = styles.topbar || {};
                styles.topbar.dock_position = e.target.value === 'bottom' ? 'bottom' : 'top';
                pushStyles(isZh() ? '已更新顶栏停靠位置' : 'Topbar dock position updated');
            };
        }
        const qsVertSide = document.getElementById('qsVertSide');
        if (qsVertSide) {
            qsVertSide.onchange = (e) => {
                styles.topbar = styles.topbar || {};
                styles.topbar.vertical_side = e.target.value === 'right' ? 'right' : 'left';
                pushStyles(isZh() ? '已更新垂直边栏停靠侧' : 'Vertical sidebar side updated');
            };
        }
        const qsVertAutoExpandToggle = document.getElementById('qsVertAutoExpandToggle');
        if (qsVertAutoExpandToggle) {
            qsVertAutoExpandToggle.onclick = () => {
                styles.topbar = styles.topbar || {};
                styles.topbar.vertical_auto_expand = !styles.topbar.vertical_auto_expand;
                pushStyles(isZh() ? '已更新垂直边栏悬停展开' : 'Vertical sidebar auto-expand updated');
            };
        }
        const qsTopbarAutoHideToggle = document.getElementById('qsTopbarAutoHideToggle');
        if (qsTopbarAutoHideToggle) {
            qsTopbarAutoHideToggle.onclick = () => {
                styles.topbar = styles.topbar || {};
                styles.topbar.auto_hide = !styles.topbar.auto_hide;
                pushStyles(isZh() ? '已更新顶栏自动隐藏' : 'Topbar auto-hide updated');
            };
        }

        // Auto Day/Night Theme Switching handlers
        const saveAutoThemeCfg = (msgZh, msgEn) => saveConfig(isZh() ? msgZh : msgEn);
        const selThemeScheduleMode = document.getElementById('selThemeScheduleMode');
        if (selThemeScheduleMode) {
            selThemeScheduleMode.onchange = (e) => {
                config.theme_schedule_mode = e.target.value || 'manual';
                saveAutoThemeCfg('已更新自动主题切换策略', 'Auto theme mode updated');
            };
        }
        const selThemeLightId = document.getElementById('selThemeLightId');
        if (selThemeLightId) {
            selThemeLightId.onchange = (e) => {
                config.theme_light_id = e.target.value || 'light';
                saveAutoThemeCfg('已更新日间主题', 'Day theme updated');
            };
        }
        const selThemeDarkId = document.getElementById('selThemeDarkId');
        if (selThemeDarkId) {
            selThemeDarkId.onchange = (e) => {
                config.theme_dark_id = e.target.value || 'dark';
                saveAutoThemeCfg('已更新夜间主题', 'Night theme updated');
            };
        }
        const inpThemeDayStart = document.getElementById('inpThemeDayStart');
        if (inpThemeDayStart) {
            inpThemeDayStart.onchange = (e) => {
                const n = Number(e.target.value);
                config.theme_day_start = Math.max(0, Math.min(23, Number.isFinite(n) && e.target.value !== '' ? Math.trunc(n) : 7));
                saveAutoThemeCfg('已更新日间开始时间', 'Day start hour updated');
            };
        }
        const inpThemeNightStart = document.getElementById('inpThemeNightStart');
        if (inpThemeNightStart) {
            inpThemeNightStart.onchange = (e) => {
                const n = Number(e.target.value);
                config.theme_night_start = Math.max(0, Math.min(23, Number.isFinite(n) && e.target.value !== '' ? Math.trunc(n) : 19));
                saveAutoThemeCfg('已更新夜间开始时间', 'Night start hour updated');
            };
        }

        // Custom Mouse Gestures, Selection Actions, Context Menu Filter, and Command Chains Studio
        const GESTURE_SLOTS = [
            ['L', '←', 'go_back'],
            ['R', '→', 'go_forward'],
            ['U', '↑', 'scroll_top'],
            ['D', '↓', 'scroll_bottom'],
            ['DR', '↓→', 'close_tab'],
            ['DL', '↓←', 'reopen_closed_tab'],
            ['UD', '↑↓', 'reload'],
            ['UR', '↑→', 'next_tab'],
            ['UL', '↑←', 'prev_tab'],
        ];
        const GESTURE_ACT_OPTS = [
            ['go_back', '后退', 'Back'],
            ['go_forward', '前进', 'Forward'],
            ['scroll_top', '回到顶部', 'Scroll to top'],
            ['scroll_bottom', '滚到底部', 'Scroll to bottom'],
            ['close_tab', '关闭标签', 'Close tab'],
            ['reopen_closed_tab', '恢复关闭标签', 'Reopen closed tab'],
            ['reload', '刷新页面', 'Reload page'],
            ['next_tab', '下一个标签', 'Next tab'],
            ['prev_tab', '上一个标签', 'Previous tab'],
            ['new_tab', '新建标签', 'New tab'],
            ['new_incognito_window', '新建无痕窗口', 'New InPrivate window'],
            ['toggle_force_dark', '切换智能夜间', 'Toggle Force Dark'],
            ['toggle_split_view', '切换分屏浏览', 'Toggle Split View'],
            ['boss_key', '一键老板键', 'Boss Key'],
            ['none', '禁用此手势', 'Disabled'],
        ];
        const CHAIN_STEP_OPTS = [
            ['', '-- 不执行 --', '-- None --'],
            ['toggle_reader', '开关阅读模式', 'Toggle Reader Mode'],
            ['toggle_force_dark', '开关智能夜间', 'Toggle Force Dark'],
            ['toggle_topbar_autohide', '开关顶栏自动隐藏', 'Toggle Topbar Auto-Hide'],
            ['toggle_split_view', '开关分屏浏览', 'Toggle Split View'],
            ['toggle_side_panel', '开关侧边栏', 'Toggle Side Panel'],
            ['toggle_incognito', '开关无痕模式', 'Toggle InPrivate'],
            ['toggle_adblock', '开关广告拦截', 'Toggle Adblock'],
            ['mute_tab', '静音当前标签', 'Mute Active Tab'],
            ['close_other_tabs', '关闭其他标签', 'Close Other Tabs'],
            ['new_tab', '新建标签页', 'New Tab'],
            ['new_incognito_window', '新建无痕窗口', 'New InPrivate Window'],
            ['capture_screenshot', '页面截图', 'Capture Screenshot'],
            ['boss_key', '老板键速隐', 'Boss Key'],
        ];

        function renderPowerWorkflowsStudio() {
            const zh = isZh();
            // 1. Gestures Table
            const gTable = document.getElementById('gesturesTable');
            if (gTable) {
                gTable.textContent = '';
                const bindings = (config.gesture_bindings && typeof config.gesture_bindings === 'object') ? config.gesture_bindings : {};
                GESTURE_SLOTS.forEach(([seq, arrows, defAct]) => {
                    const row = document.createElement('div');
                    row.className = 'rc-row';
                    const left = document.createElement('div');
                    left.style.cssText = 'display:flex;align-items:center;gap:8px;';
                    const badge = document.createElement('span');
                    badge.className = 'rc-badge';
                    badge.textContent = `${arrows} (${seq})`;
                    left.appendChild(badge);
                    const sel = document.createElement('select');
                    sel.className = 'select-input';
                    sel.style.width = '180px';
                    GESTURE_ACT_OPTS.forEach(([k, lZh, lEn]) => {
                        const opt = document.createElement('option');
                        opt.value = k;
                        opt.textContent = zh ? lZh : lEn;
                        sel.appendChild(opt);
                    });
                    sel.value = Object.prototype.hasOwnProperty.call(bindings, seq) ? bindings[seq] : defAct;
                    sel.onchange = () => {
                        config.gesture_bindings = Object.assign({}, config.gesture_bindings || {});
                        config.gesture_bindings[seq] = sel.value;
                        saveConfig(zh ? `已更新手势 ${arrows}` : `Updated gesture ${seq}`);
                    };
                    row.appendChild(left);
                    row.appendChild(sel);
                    gTable.appendChild(row);
                });
            }
            const gCol = document.getElementById('inpGestureColor');
            if (gCol && document.activeElement !== gCol) {
                gCol.value = /^#[0-9a-f]{6}$/i.test(String(config.gesture_trail_color || '')) ? config.gesture_trail_color : '#818cf8';
            }
            const gWid = document.getElementById('inpGestureWidth');
            if (gWid && document.activeElement !== gWid) {
                gWid.value = String(config.gesture_trail_width || 3);
            }

            // 2. Context Menu Visibility Chips
            const hiddenList = Array.isArray(config.hidden_context_menu_items) ? config.hidden_context_menu_items : [];
            const ctxLabels = {
                translate: zh ? '翻译' : 'Translate',
                search: zh ? '搜索' : 'Search',
                open_link: zh ? '打开链接' : 'Open Link',
                copy: zh ? '复制' : 'Copy',
                block_element: zh ? '屏蔽页面元素' : 'Block Element',
            };
            document.querySelectorAll('#ctxMenuVisibilityChips [data-ctx-item]').forEach((chip) => {
                const key = chip.getAttribute('data-ctx-item');
                const shown = !hiddenList.includes(key);
                chip.textContent = (shown ? '+ ' : '- ') + (ctxLabels[key] || key);
                chip.classList.toggle('active', shown);
                chip.style.opacity = shown ? '1' : '0.52';
            });

            // 3. Selection Actions Table
            const saTable = document.getElementById('selectionActionsTable');
            if (saTable) {
                saTable.textContent = '';
                const list = Array.isArray(config.selection_actions) ? config.selection_actions : [];
                if (!list.length) {
                    const empty = document.createElement('div');
                    empty.className = 'rc-row';
                    empty.style.color = 'var(--fnx-muted)';
                    empty.textContent = zh ? '暂无自定义划词按钮 — 可在下方添加 DeepL、ChatGPT、GitHub 等 {selection} 模板。' : 'No custom selection buttons yet — add DeepL, ChatGPT, or GitHub templates below.';
                    saTable.appendChild(empty);
                } else {
                    list.forEach((act, idx) => {
                        const row = document.createElement('div');
                        row.className = 'rc-row';
                        const info = document.createElement('div');
                        info.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;';
                        const t = document.createElement('span');
                        t.style.fontWeight = '600';
                        t.textContent = act.label;
                        const u = document.createElement('span');
                        u.style.cssText = 'font-size:11px;color:var(--fnx-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        u.textContent = act.url_template;
                        info.appendChild(t);
                        info.appendChild(u);
                        const del = document.createElement('button');
                        del.type = 'button';
                        del.className = 'action-btn compact';
                        del.textContent = zh ? '删除' : 'Remove';
                        del.onclick = () => {
                            config.selection_actions = list.filter((_, i) => i !== idx);
                            renderPowerWorkflowsStudio();
                            saveConfig(zh ? '已移除自定义划词按钮' : 'Selection action removed');
                        };
                        row.appendChild(info);
                        row.appendChild(del);
                        saTable.appendChild(row);
                    });
                }
            }

            // 4. Command Chains Table & Step Selectors
            ['selChainStep1', 'selChainStep2', 'selChainStep3'].forEach((sid, sIdx) => {
                const sEl = document.getElementById(sid);
                if (!sEl) return;
                const prev = sEl.value;
                sEl.textContent = '';
                CHAIN_STEP_OPTS.forEach(([k, lZh, lEn]) => {
                    const opt = document.createElement('option');
                    opt.value = k;
                    opt.textContent = zh ? lZh : lEn;
                    sEl.appendChild(opt);
                });
                if (prev) sEl.value = prev;
                else if (sIdx === 0) sEl.value = 'toggle_reader';
            });
            const chTable = document.getElementById('commandChainsTable');
            if (chTable) {
                chTable.textContent = '';
                const chains = Array.isArray(config.command_chains) ? config.command_chains : [];
                if (!chains.length) {
                    const empty = document.createElement('div');
                    empty.className = 'rc-row';
                    empty.style.color = 'var(--fnx-muted)';
                    empty.textContent = zh ? '暂无命令链 — 创建后可按 Ctrl+K 一键触发组合动作。' : 'No command chains yet — create a multi-step macro to run from Ctrl+K.';
                    chTable.appendChild(empty);
                } else {
                    chains.forEach((ch, idx) => {
                        const row = document.createElement('div');
                        row.className = 'rc-row';
                        const info = document.createElement('div');
                        info.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;';
                        const nm = document.createElement('span');
                        nm.style.fontWeight = '600';
                        nm.textContent = ch.name;
                        const st = document.createElement('span');
                        st.style.cssText = 'font-size:11px;color:var(--fnx-muted);';
                        st.textContent = (ch.steps || []).map((k) => {
                            const hit = CHAIN_STEP_OPTS.find((opt) => opt[0] === k);
                            return hit ? (zh ? hit[1] : hit[2]) : k;
                        }).join(' → ');
                        info.appendChild(nm);
                        info.appendChild(st);
                        const actsWrap = document.createElement('div');
                        actsWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';
                        const pinBtn = document.createElement('button');
                        pinBtn.type = 'button';
                        pinBtn.className = 'action-btn compact';
                        pinBtn.textContent = ch.pinned_to_topbar ? (zh ? '已钉顶栏' : 'Pinned') : (zh ? '钉到顶栏' : 'Pin topbar');
                        pinBtn.onclick = () => {
                            if (!ch.pinned_to_topbar && chains.filter((x) => x && x.pinned_to_topbar).length >= 4) {
                                showToast(zh ? '顶栏最多固定 4 个命令按钮' : 'Up to 4 command chains can be pinned to the topbar');
                                return;
                            }
                            chains[idx] = Object.assign({}, ch, { pinned_to_topbar: !ch.pinned_to_topbar });
                            config.command_chains = chains.slice();
                            renderPowerWorkflowsStudio();
                            saveConfig(zh ? '已更新顶栏命令按钮' : 'Topbar pinned chain updated');
                        };
                        const del = document.createElement('button');
                        del.type = 'button';
                        del.className = 'action-btn compact';
                        del.textContent = zh ? '删除' : 'Remove';
                        del.onclick = () => {
                            config.command_chains = chains.filter((_, i) => i !== idx);
                            renderPowerWorkflowsStudio();
                            saveConfig(zh ? '已删除命令链' : 'Command chain removed');
                        };
                        actsWrap.appendChild(pinBtn);
                        actsWrap.appendChild(del);
                        row.appendChild(info);
                        row.appendChild(actsWrap);
                        chTable.appendChild(row);
                    });
                }
            }

            // 5. Side Panel Custom Web Panels Table
            const wpTable = document.getElementById('webPanelsTable');
            if (wpTable) {
                wpTable.textContent = '';
                const panels = Array.isArray(config.web_panels) ? config.web_panels : [];
                if (!panels.length) {
                    const empty = document.createElement('div');
                    empty.className = 'rc-row';
                    empty.style.color = 'var(--fnx-muted)';
                    empty.textContent = zh ? '暂无固定 Web 面板 — 添加后可在侧边栏 (Alt+S) 一键切换。' : 'No pinned web panels yet — add URLs to switch in one click inside Side Panel (Alt+S).';
                    wpTable.appendChild(empty);
                } else {
                    panels.forEach((wp, idx) => {
                        const row = document.createElement('div');
                        row.className = 'rc-row';
                        const info = document.createElement('div');
                        info.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;';
                        const nm = document.createElement('span');
                        nm.style.fontWeight = '600';
                        nm.textContent = wp.label;
                        const u = document.createElement('span');
                        u.style.cssText = 'font-size:11px;color:var(--fnx-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        u.textContent = wp.url;
                        info.appendChild(nm);
                        info.appendChild(u);
                        const del = document.createElement('button');
                        del.type = 'button';
                        del.className = 'action-btn compact';
                        del.textContent = zh ? '删除' : 'Remove';
                        del.onclick = () => {
                            config.web_panels = panels.filter((_, i) => i !== idx);
                            renderPowerWorkflowsStudio();
                            saveConfig(zh ? '已移除侧边栏 Web 面板' : 'Web panel removed');
                        };
                        row.appendChild(info);
                        row.appendChild(del);
                        wpTable.appendChild(row);
                    });
                }
            }
        }

        const inpGestureColor = document.getElementById('inpGestureColor');
        if (inpGestureColor) {
            inpGestureColor.onchange = (e) => {
                config.gesture_trail_color = e.target.value;
                saveConfig(isZh() ? '已更新手势提示颜色' : 'Gesture indicator color updated');
            };
        }
        const inpGestureWidth = document.getElementById('inpGestureWidth');
        if (inpGestureWidth) {
            inpGestureWidth.onchange = (e) => {
                config.gesture_trail_width = Math.max(1, Math.min(8, Number(e.target.value) || 3));
                saveConfig(isZh() ? '已更新手势边框粗细' : 'Gesture border emphasis updated');
            };
        }
        const btnResetGestures = document.getElementById('btnResetGestures');
        if (btnResetGestures) {
            btnResetGestures.onclick = () => {
                config.gesture_bindings = {};
                config.gesture_trail_color = '';
                config.gesture_trail_width = 3;
                renderPowerWorkflowsStudio();
                saveConfig(isZh() ? '已恢复默认鼠标手势' : 'Mouse gestures reset to defaults');
            };
        }
        document.querySelectorAll('#ctxMenuVisibilityChips [data-ctx-item]').forEach((chip) => {
            chip.onclick = () => {
                const key = chip.getAttribute('data-ctx-item');
                const cur = Array.isArray(config.hidden_context_menu_items) ? config.hidden_context_menu_items.slice() : [];
                const idx = cur.indexOf(key);
                if (idx >= 0) cur.splice(idx, 1);
                else cur.push(key);
                config.hidden_context_menu_items = cur;
                renderPowerWorkflowsStudio();
                saveConfig(isZh() ? '已更新右键菜单显示项' : 'Context menu visibility updated');
            };
        });
        const btnAddSelAct = document.getElementById('btnAddSelAct');
        if (btnAddSelAct) {
            btnAddSelAct.onclick = () => {
                const zh = isZh();
                const lblEl = document.getElementById('inpSelActLabel');
                const urlEl = document.getElementById('inpSelActUrl');
                const label = (lblEl && lblEl.value || '').trim();
                const tpl = (urlEl && urlEl.value || '').trim();
                if (!label || !/^https?:\/\//i.test(tpl)) {
                    showToast(zh ? '请输入按钮名称与 http(s):// 模板网址' : 'Enter a label and http(s):// URL template');
                    return;
                }
                if (!tpl.includes('{selection}') && !tpl.includes('{q}') && !tpl.includes('%s')) {
                    showToast(zh ? '模板网址需包含 {selection} 占位符（例如 https://site.com/?q={selection}）' : 'URL template must include {selection} (e.g. https://site.com/?q={selection})');
                    return;
                }
                const list = Array.isArray(config.selection_actions) ? config.selection_actions.slice() : [];
                list.push({ id: 'sa-' + Date.now(), label: label.slice(0, 24), url_template: tpl });
                config.selection_actions = list;
                if (lblEl) lblEl.value = '';
                if (urlEl) urlEl.value = '';
                renderPowerWorkflowsStudio();
                saveConfig(zh ? '已添加划词快捷按钮' : 'Selection action added');
            };
        }
        const btnAddChain = document.getElementById('btnAddChain');
        if (btnAddChain) {
            btnAddChain.onclick = () => {
                const zh = isZh();
                const nmEl = document.getElementById('inpChainName');
                const name = (nmEl && nmEl.value || '').trim();
                const steps = ['selChainStep1', 'selChainStep2', 'selChainStep3']
                    .map((id) => (document.getElementById(id) && document.getElementById(id).value) || '')
                    .filter(Boolean);
                if (!name || !steps.length) {
                    showToast(zh ? '请输入命令链名称并至少选择一个动作' : 'Enter a chain name and at least one step');
                    return;
                }
                const list = Array.isArray(config.command_chains) ? config.command_chains.slice() : [];
                list.push({ id: 'ch-' + Date.now(), name: name.slice(0, 32), steps });
                config.command_chains = list;
                if (nmEl) nmEl.value = '';
                renderPowerWorkflowsStudio();
                saveConfig(zh ? `已创建命令链「${name}」` : `Command chain "${name}" saved`);
            };
        }
        const btnAddSampleChain = document.getElementById('btnAddSampleChain');
        if (btnAddSampleChain) {
            btnAddSampleChain.onclick = () => {
                const zh = isZh();
                const list = Array.isArray(config.command_chains) ? config.command_chains.slice() : [];
                list.push({
                    id: 'ch-zen-' + Date.now(),
                    name: zh ? '沉浸阅读模式' : 'Zen Reading Mode',
                    steps: ['toggle_reader', 'toggle_force_dark', 'toggle_topbar_autohide'],
                    pinned_to_topbar: false,
                });
                config.command_chains = list;
                renderPowerWorkflowsStudio();
                saveConfig(zh ? '已添加「沉浸阅读模式」命令链（按 Ctrl+K 调用）' : 'Added "Zen Reading Mode" chain (run via Ctrl+K)');
            };
        }

        // Startup Mode, Tab Behavior, Address Bar Display, Side Panel, Scrollbar/Motion & Reader Studio handlers
        const bindSelCfg = (id, key, msgZh, msgEn) => {
            const el = document.getElementById(id);
            if (el) el.onchange = (e) => { config[key] = e.target.value; saveConfig(isZh() ? msgZh : msgEn); };
        };
        const bindBoolCfg = (id, key, msgZh, msgEn) => {
            const el = document.getElementById(id);
            if (el) el.onclick = () => { config[key] = !(config[key] === undefined ? true : config[key]); saveConfig(isZh() ? msgZh : msgEn); };
        };
        const selStartupModeEl = document.getElementById('selStartupMode');
        if (selStartupModeEl) {
            selStartupModeEl.onchange = (e) => {
                const v = e.target.value;
                config.startup_mode = v;
                config.restore_session = v === 'restore';
                syncFormControls();
                saveConfig(isZh() ? '已更新启动行为' : 'Startup behavior updated');
            };
        }
        const inpStartupUrlsEl = document.getElementById('inpStartupUrls');
        if (inpStartupUrlsEl) {
            let startupUrlTimer = null;
            const saveStartupUrls = (silent) => {
                config.startup_urls = inpStartupUrlsEl.value
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((u) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : 'https://' + u))
                    .slice(0, 10);
                if (silent) sendIpc({ type: 'SAVE_CONFIG', config: config });
                else saveConfig(isZh() ? '已保存固定启动页组' : 'Startup URLs saved');
            };
            inpStartupUrlsEl.oninput = () => {
                clearTimeout(startupUrlTimer);
                startupUrlTimer = setTimeout(() => saveStartupUrls(true), 600);
            };
            inpStartupUrlsEl.onchange = () => {
                clearTimeout(startupUrlTimer);
                saveStartupUrls(false);
            };
        }
        bindSelCfg('selNewTabPos', 'new_tab_position', '已更新新标签打开位置', 'New tab position updated');
        bindSelCfg('selCloseTabFocus', 'close_tab_focus', '已更新关闭标签后焦点策略', 'Close tab focus updated');
        bindSelCfg('selTabDblClick', 'tab_dblclick_action', '已更新双击标签动作', 'Tab double-click action updated');
        const btnWheelEl = document.getElementById('btnWheelSwitchTabsToggle');
        if (btnWheelEl) btnWheelEl.onclick = () => { config.wheel_switch_tabs = !config.wheel_switch_tabs; saveConfig(isZh() ? '已更新滚轮切换标签' : 'Wheel tab switching updated'); };
        bindBoolCfg('btnTabHoverPreviewToggle', 'tab_hover_preview', '已更新标签悬停预览', 'Tab hover preview updated');
        const btnFullUrlEl = document.getElementById('btnShowFullUrlToggle');
        if (btnFullUrlEl) btnFullUrlEl.onclick = () => { config.show_full_url = !config.show_full_url; saveConfig(isZh() ? '已切换完整网址显示' : 'Full URL display updated'); };
        bindBoolCfg('btnSearchSuggestToggle', 'search_suggestions_enabled', '已更新在线搜索建议', 'Search suggestions updated');
        bindBoolCfg('btnShowAddrLockToggle', 'show_addr_lock', '已更新地址栏安全锁图标', 'Address lock icon updated');
        bindBoolCfg('btnShowAddrHintToggle', 'show_addr_hint', '已更新地址栏快捷键提示', 'Address hint badge updated');
        bindSelCfg('selSidePanelSide', 'side_panel_side', '已更新侧边栏停靠侧', 'Side Panel dock side updated');
        const btnAddWebPanelEl = document.getElementById('btnAddWebPanel');
        if (btnAddWebPanelEl) {
            btnAddWebPanelEl.onclick = () => {
                const zh = isZh();
                const lEl = document.getElementById('inpWebPanelLabel');
                const uEl = document.getElementById('inpWebPanelUrl');
                const label = (lEl && lEl.value || '').trim();
                const rawUrl = (uEl && uEl.value || '').trim();
                const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : (rawUrl ? 'https://' + rawUrl : '');
                if (!label || !/^https?:\/\//i.test(url)) {
                    showToast(zh ? '请输入面板名称与有效网址' : 'Enter panel name and valid URL');
                    return;
                }
                const list = Array.isArray(config.web_panels) ? config.web_panels.slice() : [];
                list.push({ id: 'wp-' + Date.now(), label: label.slice(0, 20), url });
                config.web_panels = list;
                if (lEl) lEl.value = '';
                if (uEl) uEl.value = '';
                renderPowerWorkflowsStudio();
                saveConfig(zh ? `已固定侧边栏面板「${label}」` : `Pinned Web Panel "${label}"`);
            };
        }
        const qsSbEl = document.getElementById('qsScrollbarStyle');
        if (qsSbEl) {
            qsSbEl.onchange = (e) => {
                ensureTokens().scrollbar_style = e.target.value || 'default';
                pushStyles(isZh() ? '已更新全局滚动条风格' : 'Scrollbar style updated');
            };
        }
        const qsAnimEl = document.getElementById('qsAnimSpeed');
        const applyAnimSpeedChoice = (valStr) => {
            const spd = Number(valStr);
            const cleanSpd = Number.isFinite(spd) ? Math.max(0, Math.min(2, spd)) : 1.0;
            ensureTokens().animation_speed = cleanSpd;
            config.reduce_animations = cleanSpd === 0;
            saveConfig(isZh() ? '已更新动画效果与质量' : 'Animation quality updated');
            pushStyles(isZh() ? '已更新动画效果与质量' : 'Animation quality updated');
        };
        if (qsAnimEl) {
            qsAnimEl.onchange = (e) => applyAnimSpeedChoice(e.target.value);
        }
        const perfAnimSelEl = document.getElementById('selPerfAnimQuality');
        if (perfAnimSelEl) {
            perfAnimSelEl.onchange = (e) => applyAnimSpeedChoice(e.target.value);
        }
        const ensureReader = () => {
            styles.reader = Object.assign({ theme: 'auto', font_family: 'sans', font_size: 18, line_height: 1.75, max_width: 720 }, styles.reader || {});
            return styles.reader;
        };
        [
            ['qsReaderTheme', 'theme', false, 0, 0, 'auto'],
            ['qsReaderFont', 'font_family', false, 0, 0, 'sans'],
            ['qsReaderSize', 'font_size', true, 14, 28, 18],
            ['qsReaderLineHeight', 'line_height', true, 1.35, 2.3, 1.75],
            ['qsReaderWidth', 'max_width', true, 520, 1040, 720],
        ].forEach(([id, key, isNum, minV, maxV, fallback]) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.onchange = (e) => {
                if (isNum) {
                    const raw = Number(e.target.value);
                    const clamped = Number.isFinite(raw) ? Math.max(minV, Math.min(maxV, raw)) : fallback;
                    ensureReader()[key] = clamped;
                    el.value = String(clamped);
                } else {
                    ensureReader()[key] = e.target.value || fallback;
                }
                pushStyles(isZh() ? '已更新阅读模式排版' : 'Reader Mode typography updated');
            };
        });
        const qsIncogAccent = document.getElementById('qsIncogAccent');
        if (qsIncogAccent) {
            qsIncogAccent.onchange = (e) => {
                ensureTokens().incognito_accent = e.target.value;
                pushStyles(isZh() ? '已更新无痕模式强调色' : 'InPrivate accent color updated');
            };
        }
        const btnResetDesignTokens = document.getElementById('btnResetDesignTokens');
        if (btnResetDesignTokens) {
            btnResetDesignTokens.onclick = () => {
                styles.tokens = {
                    font_sans: '',
                    font_mono: '',
                    font_size_scale: 1.0,
                    radius_scale: 1.0,
                    glass_blur: 0,
                    surface_opacity: 100,
                    window_controls_style: 'windows',
                    incognito_accent: '#8b5cf6',
                    chrome_css: '',
                    pages_css: ''
                };
                pushStyles(isZh() ? '已恢复默认 UI 设计变量' : 'UI design tokens reset to defaults');
            };
        }
        const CSS_SNIPPETS = {
            glow_tab: '.fnx-tab-item.active {\n  box-shadow: 0 0 12px color-mix(in srgb, var(--fnx-accent) 42%, transparent);\n  border-color: color-mix(in srgb, var(--fnx-accent) 60%, transparent);\n}',
            pill_addr: '#__fynexo_addr_slot__ {\n  border-radius: 999px !important;\n}',
            accent_line: '#__fynexo_topbar__ {\n  box-shadow: inset 0 2px 0 var(--fnx-accent);\n}',
            hide_tab_close: '.fnx-tab-item:not(:hover) .fnx-tab-close {\n  opacity: 0 !important;\n}'
        };
        document.querySelectorAll('#cssSnippetChips [data-css-snip]').forEach((chip) => {
            chip.onclick = () => {
                const ta = document.getElementById('qsChromeCss');
                const snip = CSS_SNIPPETS[chip.dataset.cssSnip];
                if (!ta || !snip) return;
                const prev = ta.value.trim();
                ta.value = prev ? (prev + '\n\n' + snip) : snip;
                ensureTokens().chrome_css = ta.value;
                pushStyles(isZh() ? '已插入并应用 CSS 片段' : 'CSS snippet applied');
            };
        });
        const btnApplyFullCss = document.getElementById('btnApplyFullCss');
        if (btnApplyFullCss) {
            btnApplyFullCss.onclick = () => {
                const tkObj = ensureTokens();
                const cEl = document.getElementById('qsChromeCss');
                const pEl = document.getElementById('qsPagesCss');
                tkObj.chrome_css = cEl ? cEl.value : '';
                tkObj.pages_css = pEl ? pEl.value : '';
                pushStyles(isZh() ? '已应用全局自定义 CSS' : 'Global custom CSS applied');
            };
        }
        const btnClearFullCss = document.getElementById('btnClearFullCss');
        if (btnClearFullCss) {
            btnClearFullCss.onclick = () => {
                const tkObj = ensureTokens();
                tkObj.chrome_css = '';
                tkObj.pages_css = '';
                const cEl = document.getElementById('qsChromeCss');
                const pEl = document.getElementById('qsPagesCss');
                if (cEl) cEl.value = '';
                if (pEl) pEl.value = '';
                pushStyles(isZh() ? '已清空全局自定义 CSS' : 'Global custom CSS cleared');
            };
        }
        document.getElementById('qsBookmarksBar').onchange = (e) => {
            styles.topbar = styles.topbar || {};
            styles.topbar.bookmarks_bar = e.target.value;
            pushStyles((isZh() ? '书签栏显示：' : 'Shortcuts bar: ') + e.target.value);
        };
        document.getElementById('qsTopbarHeight').onchange = (e) => {
            styles.topbar = styles.topbar || {};
            styles.topbar.height = e.target.value.trim() || '40px';
            pushStyles(isZh() ? '已更新顶栏高度' : 'Nav bar height updated');
        };
        const qsTitlebarInput = document.getElementById('qsTitlebarHeight');
        if (qsTitlebarInput) {
            qsTitlebarInput.onchange = (e) => {
                styles.topbar = styles.topbar || {};
                styles.topbar.titlebar_height = e.target.value.trim() || '42px';
                pushStyles(isZh() ? '已更新标签行高度' : 'Titlebar height updated');
            };
        }
        const qsVertWInput = document.getElementById('qsVertWidth');
        if (qsVertWInput) {
            qsVertWInput.onchange = (e) => {
                styles.topbar = styles.topbar || {};
                styles.topbar.vertical_width = e.target.value.trim() || '216px';
                pushStyles(isZh() ? '已更新竖排边栏宽度' : 'Vertical tab sidebar width updated');
            };
        }
        [
            ['qsBtnCopyToggle', 'show_copy_btn', '复制网址按钮', 'Copy URL button'],
            ['qsBtnStarToggle', 'show_star_btn', '收藏按钮', 'Bookmark button'],
            ['qsBtnShieldToggle', 'show_shield_btn', '拦截盾按钮', 'Shield button'],
            ['qsBtnDlToggle', 'show_downloads_btn', '下载按钮', 'Downloads button']
        ].forEach(([elId, field, zhLabel, enLabel]) => {
            const btn = document.getElementById(elId);
            if (!btn) return;
            btn.onclick = () => {
                styles.topbar = styles.topbar || {};
                const next = styles.topbar[field] === false;
                styles.topbar[field] = next;
                pushStyles(isZh()
                    ? `${zhLabel}${next ? '已显示' : '已隐藏'}`
                    : `${enLabel} ${next ? 'shown' : 'hidden'}`);
            };
        });
        document.getElementById('qsAddrMode').onchange = (e) => {
            styles.address_bar = styles.address_bar || {};
            styles.address_bar.mode = e.target.value;
            pushStyles((isZh() ? '地址栏样式：' : 'Address bar mode: ') + e.target.value);
        };
        document.getElementById('qsAddrPos').onchange = (e) => {
            styles.address_bar = styles.address_bar || {};
            styles.address_bar.position = e.target.value;
            pushStyles((isZh() ? '地址栏对齐：' : 'Omnibox aligned ') + e.target.value);
        };
        document.getElementById('qsAddrWidth').onchange = (e) => {
            styles.address_bar = styles.address_bar || {};
            styles.address_bar.width = e.target.value.trim() || '320px';
            pushStyles(isZh() ? '已更新地址栏宽度' : 'Address capsule width updated');
        };
        const tabHInput = document.getElementById('qsTabHeight');
        if (tabHInput) {
            tabHInput.onchange = (e) => {
                styles.tabs = styles.tabs || {};
                styles.tabs.height = e.target.value.trim() || '36px';
                pushStyles(isZh() ? '已更新标签高度' : 'Tab item height updated');
            };
        }
        document.getElementById('qsTabWidth').onchange = (e) => {
            styles.tabs = styles.tabs || {};
            styles.tabs.width = e.target.value.trim() || '152px';
            pushStyles(isZh() ? '已更新标签宽度' : 'Tab width updated');
        };
        document.getElementById('qsTabRadius').onchange = (e) => {
            styles.tabs = styles.tabs || {};
            styles.tabs.border_radius = e.target.value.trim() || '7px';
            pushStyles(isZh() ? '已更新标签圆角' : 'Tab corner radius updated');
        };
        const tabGapInput = document.getElementById('qsTabGap');
        if (tabGapInput) {
            tabGapInput.onchange = (e) => {
                styles.tabs = styles.tabs || {};
                styles.tabs.gap = e.target.value.trim() || '0px';
                pushStyles(isZh() ? '已更新标签间距' : 'Tab spacing (gap) updated');
            };
        }
        document.getElementById('qsTabDotToggle').onclick = () => {
            styles.tabs = styles.tabs || {};
            styles.tabs.show_indicator_dot = styles.tabs.show_indicator_dot === false ? true : false;
            pushStyles(isZh() ? '已更新网站图标徽标显示' : 'Updated tab badge');
        };
        document.getElementById('qsMobilePos').onchange = (e) => {
            styles.mobile_bar = styles.mobile_bar || {};
            styles.mobile_bar.position = e.target.value;
            pushStyles((isZh() ? '手机底栏位置：' : 'Mobile bar docked to ') + e.target.value);
        };
        document.getElementById('qsMobileHeight').onchange = (e) => {
            styles.mobile_bar = styles.mobile_bar || {};
            styles.mobile_bar.height = e.target.value.trim() || '54px';
            pushStyles(isZh() ? '已更新手机底栏高度' : 'Mobile bar height updated');
        };
        document.getElementById('qsFullWidthToggle').onclick = () => {
            styles.settings_page = styles.settings_page || {};
            styles.settings_page.full_width = styles.settings_page.full_width === false ? true : false;
            pushStyles(isZh() ? '已更新设置页宽屏模式' : 'Workspace width updated');
        };

        document.getElementById('qsNtTitle').onchange = (e) => {
            styles.newtab = styles.newtab || {};
            styles.newtab.title = e.target.value;
            pushStyles(isZh() ? '已更新起始页标题' : 'Start page title updated');
        };
        document.getElementById('qsNtSub').onchange = (e) => {
            styles.newtab = styles.newtab || {};
            styles.newtab.subtitle = e.target.value;
            pushStyles(isZh() ? '已更新起始页副标题' : 'Start page subtitle updated');
        };
        document.getElementById('qsNtCols').onchange = (e) => {
            styles.newtab = styles.newtab || {};
            styles.newtab.shortcuts_columns = Number(e.target.value) || 0;
            pushStyles(isZh() ? '已更新常用网站列数' : 'Shortcuts grid columns updated');
        };
        document.getElementById('qsNtClockToggle').onclick = () => {
            styles.newtab = styles.newtab || {};
            styles.newtab.show_clock = styles.newtab.show_clock === false ? true : false;
            pushStyles(isZh() ? '已切换起始页大时钟显示' : 'Start page clock updated');
        };
        document.getElementById('qsNt24hToggle').onclick = () => {
            styles.newtab = styles.newtab || {};
            styles.newtab.use_24h_clock = styles.newtab.use_24h_clock === false ? true : false;
            pushStyles(isZh() ? '已切换小时制格式' : 'Clock format updated');
        };
        document.getElementById('qsNtScToggle').onclick = () => {
            styles.newtab = styles.newtab || {};
            styles.newtab.show_shortcuts = styles.newtab.show_shortcuts === false ? true : false;
            pushStyles(isZh() ? '已更新常用网站模块显示' : 'Start page shortcuts visibility updated');
        };
        document.getElementById('qsNtHistToggle').onclick = () => {
            styles.newtab = styles.newtab || {};
            styles.newtab.show_history = styles.newtab.show_history === false ? true : false;
            pushStyles(isZh() ? '已更新最近访问记录显示' : 'Start page history visibility updated');
        };
        const qsNtWpEl = document.getElementById('qsNtWallpaper');
        if (qsNtWpEl) {
            qsNtWpEl.onchange = (e) => {
                styles.newtab = styles.newtab || {};
                styles.newtab.background_image = e.target.value.trim();
                pushStyles(isZh()
                    ? (styles.newtab.background_image ? '已更新起始页壁纸' : '已清除起始页壁纸')
                    : (styles.newtab.background_image ? 'Start page wallpaper updated' : 'Start page wallpaper cleared'));
            };
        }
        const btnWpUp = document.getElementById('btnNtWallpaperUpload');
        const inpWpFile = document.getElementById('fileNtWallpaper');
        if (btnWpUp && inpWpFile) {
            btnWpUp.onclick = () => inpWpFile.click();
            inpWpFile.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                e.target.value = '';
                if (!file) return;
                if (file.size > 4 * 1024 * 1024) {
                    showToast(isZh() ? '请选择小于 4 MB 的图片文件' : 'Please choose an image under 4 MB');
                    return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                    styles.newtab = styles.newtab || {};
                    styles.newtab.background_image = String(reader.result || '');
                    pushStyles(isZh() ? '已上传并应用起始页壁纸' : 'Start page wallpaper uploaded');
                };
                reader.readAsDataURL(file);
            });
        }
        const btnWpClr = document.getElementById('btnNtWallpaperClear');
        if (btnWpClr) {
            btnWpClr.onclick = () => {
                styles.newtab = styles.newtab || {};
                styles.newtab.background_image = '';
                pushStyles(isZh() ? '已清除起始页壁纸' : 'Start page wallpaper cleared');
            };
        }
        const qsNtDimEl = document.getElementById('qsNtDim');
        if (qsNtDimEl) {
            qsNtDimEl.onchange = (e) => {
                styles.newtab = styles.newtab || {};
                const n = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                styles.newtab.background_dim = Math.round(n);
                pushStyles(isZh() ? `壁纸暗度设为 ${styles.newtab.background_dim}%` : `Wallpaper dim set to ${styles.newtab.background_dim}%`);
            };
        }
        const qsNtBlurEl = document.getElementById('qsNtBlur');
        if (qsNtBlurEl) {
            qsNtBlurEl.onchange = (e) => {
                styles.newtab = styles.newtab || {};
                const n = Math.max(0, Math.min(24, Number(e.target.value) || 0));
                styles.newtab.background_blur = Math.round(n);
                pushStyles(isZh() ? `壁纸模糊设为 ${styles.newtab.background_blur}px` : `Wallpaper blur set to ${styles.newtab.background_blur}px`);
            };
        }

        const UI_STYLE_PRESETS = {
            compact: {
                msgZh: '已切换为「极简紧凑」布局',
                msgEn: 'Applied Compact UI preset',
                topbar: { layout: 'compact', height: '42px', titlebar_height: '44px', button_radius: '7px' },
                tabs: { height: '32px', width: '184px', border_radius: '7px', gap: '4px' },
                address_bar: { border_radius: '8px', height: '30px' }
            },
            deck: {
                msgZh: '已切换为「经典双栏」布局',
                msgEn: 'Applied Deck UI preset',
                topbar: { layout: 'deck', height: '42px', titlebar_height: '44px', button_radius: '7px' },
                tabs: { height: '32px', width: '204px', border_radius: '8px', gap: '4px' },
                address_bar: { border_radius: '8px', height: '30px' }
            },
            pill: {
                msgZh: '已切换为「大圆角胶囊」风格',
                msgEn: 'Applied Pill UI preset',
                topbar: { layout: 'deck', height: '42px', titlebar_height: '44px', button_radius: '999px' },
                tabs: { height: '32px', width: '210px', border_radius: '999px', gap: '6px' },
                address_bar: { border_radius: '999px', height: '30px' }
            },
            vertical: {
                msgZh: '已切换为「左侧竖排标签栏」风格',
                msgEn: 'Applied Vertical Sidebar preset',
                topbar: { layout: 'vertical', vertical_width: '216px', height: '42px', titlebar_height: '44px' },
                tabs: { height: '32px', width: '204px', border_radius: '8px', gap: '4px' },
                address_bar: { border_radius: '8px', height: '30px' }
            },
            glass: {
                msgZh: '已切换为「亚克力毛玻璃」风格',
                msgEn: 'Applied Frosted Glass preset',
                topbar: {
                    height: '42px',
                    titlebar_height: '44px',
                    background: 'color-mix(in srgb, var(--fnx-panel) 76%, transparent)',
                    custom_css: 'backdrop-filter: blur(16px) saturate(140%); -webkit-backdrop-filter: blur(16px) saturate(140%);'
                },
                tabs: { height: '32px', border_radius: '10px' },
                address_bar: { border_radius: '10px', height: '30px' }
            }
        };

        document.querySelectorAll('[data-ui-preset]').forEach((btn) => {
            btn.onclick = () => {
                const key = btn.dataset.uiPreset;
                const p = UI_STYLE_PRESETS[key];
                if (!p) return;
                styles.topbar = Object.assign({}, styles.topbar || {}, p.topbar);
                styles.tabs = Object.assign({}, styles.tabs || {}, p.tabs);
                styles.address_bar = Object.assign({}, styles.address_bar || {}, p.address_bar);
                pushStyles(isZh() ? p.msgZh : p.msgEn);
            };
        });

        document.querySelectorAll('[data-wp]').forEach((btn) => {
            btn.onclick = () => {
                styles.newtab = styles.newtab || {};
                styles.newtab.background_image = btn.dataset.wp || '';
                pushStyles(styles.newtab.background_image
                    ? (isZh() ? `已切换壁纸：${btn.textContent}` : `Applied wallpaper: ${btn.textContent}`)
                    : (isZh() ? '已恢复默认无壁纸' : 'Cleared Start page wallpaper'));
            };
        });

        const jsonEditorEl = document.getElementById('jsonEditor');
        let validateTimer = null;
        jsonEditorEl.addEventListener('input', () => {
            if (validateTimer) clearTimeout(validateTimer);
            validateTimer = setTimeout(() => {
                try {
                    JSON.parse(jsonEditorEl.value);
                    setJsonStatus(false, isZh() ? 'JSON 语法正确 — 点击“应用并保存”或按 Ctrl+S 生效。' : 'Syntax valid — click Apply & save or press Ctrl+S.');
                } catch (err) {
                    setJsonStatus(true, (isZh() ? '语法错误：' : 'Syntax error: ') + err.message);
                }
            }, 180);
        });

        document.getElementById('btnSaveJson').onclick = () => {
            try {
                const parsed = JSON.parse(jsonEditorEl.value);
                styles = parsed;
                renderColorTokensStudio();
                applySettingsSurface();
                syncFormControls();
                jsonEditorEl.value = JSON.stringify(styles, null, 2);
                sendIpc({ type: 'SAVE_STYLES', styles: styles });
                setJsonStatus(false, isZh() ? 'JSON 校验通过 — 已实时应用并保存到磁盘。' : 'Valid JSON — applied live and saved to disk.');
                showToast(isZh() ? '已保存 styles.json' : 'Saved styles.json');
            } catch (err) {
                setJsonStatus(true, (isZh() ? 'JSON 格式错误：' : 'Invalid JSON: ') + err.message);
            }
        };

        document.getElementById('btnReloadJson').onclick = () => {
            sendIpc({ type: 'RELOAD_STYLES' });
            showToast(isZh() ? '已从磁盘重新加载 JSON 配置' : 'Reloaded JSON files from disk');
        };
        document.getElementById('btnResetJson').onclick = () => {
            sendIpc({ type: 'RESET_STYLES' });
            showToast(isZh() ? '已恢复组件默认样式' : 'Reset component styles to defaults');
        };

        jsonEditorEl.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = jsonEditorEl.selectionStart;
                const end = jsonEditorEl.selectionEnd;
                jsonEditorEl.value = jsonEditorEl.value.substring(0, start) + '  ' + jsonEditorEl.value.substring(end);
                jsonEditorEl.selectionStart = jsonEditorEl.selectionEnd = start + 2;
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                document.getElementById('btnSaveJson').click();
            }
        });

        // Cursor-style Real Single-View Switching + Enhanced Bilingual Settings Search
        const navLinks = Array.from(document.querySelectorAll('.nav-link'));
        const viewBlocks = Array.from(document.querySelectorAll('.sec-block'));
        const settingsSearchInp = document.getElementById('inputSettingsSearch');
        const settingsSearchKbd = document.getElementById('settingsSearchKbd');
        const btnClearSettingsSearch = document.getElementById('btnClearSettingsSearch');
        const settingsSearchBanner = document.getElementById('settingsSearchBanner');
        const settingsSearchSummary = document.getElementById('settingsSearchSummary');
        const btnBannerClearSearch = document.getElementById('btnBannerClearSearch');
        const settingsSearchEmpty = document.getElementById('settingsSearchEmpty');
        const settingsSearchEmptyTitle = document.getElementById('settingsSearchEmptyTitle');
        const settingsSearchEmptyHint = document.getElementById('settingsSearchEmptyHint');
        const settingsSearchQuickChips = document.getElementById('settingsSearchQuickChips');

        const SECTION_SEARCH_ALIASES = {
            'sec-appearance': 'appearance theme color palette dark light 主题 外观 颜色 调色盘 深色 浅色 夜间 皮肤',
            'sec-styles': 'component studio topbar tab address bar omnibox bookmarks bar wallpaper newtab start page json layout vertical compact deck glass 顶栏 布局 标签栏 地址栏 书签栏 起始页 壁纸 模糊 圆角 宽度 竖排',
            'sec-general': 'browsing tabs language homepage user agent ua mobile desktop zoom window download save as translate default browser restore session confirm close exit prompt devtools console profile workspace snapshot font selection popup turbo idm thread 浏览 标签 语言 中文 英文 主页 起始页 伪装 手机 桌面 缩放 窗口 下载 另存为 翻译 默认浏览器 恢复 会话 关闭 防误触 确认 弹窗 退出 开发者 账户 配置 多开 工作区 快照 字体 划词 浮窗 多线程 加速',
            'sec-performance': 'performance ram memory cpu gpu sleep efficiency cache trim hardware acceleration zero fx animation preset 性能 内存 占用 省电 休眠 睡眠 标签缓存 硬件加速 动画 流畅 极简 预设',
            'sec-modes': 'contextual mode auto trigger developer study focus media cinema domain 场景 模式 自动切换 开发 学习 专注 影音 域名',
            'sec-search': 'search engine google duckduckgo bing baidu bang trigger !gh !yt 搜索 引擎 快捷指令',
            'sec-bookmarks': 'shortcuts bookmarks favorites folder reading list later import export html 快捷方式 书签 收藏 稍后阅读 文件夹 导入 导出',
            'sec-shortcuts': 'keybinds hotkeys keyboard shortcuts ctrl alt shift boss key panic hide mute 快捷键 键盘 绑定 组合键 老板键 速隐 隐藏',
            'sec-rules': 'adblock shield tracker block whitelist blacklist domain filter easylist easyprivacy subscription cosmetic element picker pin lock parental gambling adult 18+ nsfw popup popunder 广告 拦截 追踪 屏蔽 白名单 黑名单 规则 盾牌 订阅 过滤 元素 隐藏 保护锁 家长控制 密码 赌博 成人 弹窗',
            'sec-passwords': 'password vault autofill login credential csv generator dpapi key 密码 密码库 自动填充 登录 导入 导出 生成器 凭证',
            'sec-privacy': 'privacy data https incognito private cache cookies history permissions camera microphone location notification clipboard backup bundle sync webdav gist cloud shared tabs password autofill proxy socks5 http clearurls utm tracking redirect import migrate chrome edge brave firefox 18+ nsfw adult rta filter purge 隐私 数据 安全 无痕 缓存 历史记录 权限 摄像头 麦克风 定位 通知 剪贴板 备份 导出 导入 迁移 云同步 同步 共享标签 密码 自动填充 代理 净化 追踪 参数 外链 中转 成人 敏感 过滤 屏蔽 私密域名',
            'sec-extensions': 'extensions scriptforge userscript gm chrome store crx zip cloud supabase reader side panel youtube github media booster gesture 扩展 插件 脚本 油猴 商店 侧边栏 阅读模式 音量 手势 云端',
        };

        const ELEMENT_SEARCH_ALIASES = {
            'selInterfaceLang': 'language zh en 中文 英文 界面语言',
            'inputHomepage': 'homepage start page newtab 主页 起始页 新标签',
            'uaModeGroup': 'ua user agent mobile desktop system spoof client hints 伪装 手机 桌面 身份标识',
            'btnZoomOut': 'zoom scale font size 缩放 放大 缩小 字号',
            'windowModeGroup': 'window multi single 多窗口 单窗口',
            'inputDownloadsDir': 'download folder directory path browse 下载 文件夹 路径 目录 浏览 选择',
            'btnAskDownloadToggle': 'download save as dialog ask prompt 下载 另存为 询问 弹窗',
            'selTranslateProvider': 'translate google bing youdao 翻译 网页翻译',
            'proxyModeGroup': 'proxy socks5 http direct system network 代理 网络',
            'syncProviderGroup': 'cloud sync webdav gist github backup 云同步 同步 备份',
            'btnCleanUrlsToggle': 'utm tracking clean url strip 追踪 参数 净化',
            'contentFilterGroup': '18+ nsfw adult gambling filter moderate strict 过滤 成人 赌博',
            'btnShieldPinToggle': 'shield pin lock parental password 保护锁 家长控制 密码',
            'btnPopupBlockerToggle': 'popup popunder block ad redirect 弹窗 拦截',
            'btnSetDefaultBrowser': 'default browser windows version update upgrade onboarding guide 默认浏览器 版本 更新 升级 欢迎向导',
            'btnConfirmCloseToggle': 'confirm close window exit prompt dialog accidental 关闭 防误触 确认 弹窗 退出',
            'devtoolsModeGroup': 'devtools f12 docked in-window separate drawer 开发者工具 内嵌 独立窗口 面板',
            'btnAllowPageEvalToggle': 'devtools f12 console eval js 开发者工具 控制台 调试',
            'profilesTable': 'profile account multi user work personal 账户 配置 多开 隔离',
            'workspacesTable': 'workspace snapshot tabs save restore 工作区 快照 标签组',
            'btnCustomColorsToggle': 'color palette custom accent 调色盘 主题色 强调色',
            'themeGrid': 'theme dark light midnight nord gruvbox dracula tokyo 主题 配色 深色 浅色',
            'btnEfficiencyToggle': 'efficiency mode ram memory edge 效率模式 省内存',
            'perfCacheModeGroup': 'cache tab limit memory 后台缓存 标签数量 内存',
            'selTabSleepMinutes': 'sleep idle tab timeout 休眠 睡眠 自动释放',
            'btnAutoTrimToggle': 'ram trim working set memory 内存压缩 清理',
            'btnPerfToggle': 'zero fx blur shadow gpu 零特效 模糊 阴影 显卡',
            'btnReduceAnimToggle': 'animation motion transition 动画 过渡 流畅',
            'btnHwAccelToggle': 'gpu hardware acceleration 硬件加速 显卡',
            'btnChromeExtEngineToggle': 'chrome extension engine crx 扩展引擎',
            'btnHttpsFirstToggle': 'https ssl tls security 加密 安全连接',
            'btnIncognitoToggle': 'incognito private mode 无痕 隐私模式',
            'btnBiometricLockToggle': 'biometric fingerprint face lock vault private 生物识别 指纹 面容 密码锁 无痕保护',
            'btnClearSiteData': 'cache cookies storage clear 缓存 清理 清除',
            'sitePermissionsTable': 'permission camera mic microphone geolocation notification clipboard 权限 摄像头 麦克风 位置 通知 剪贴板',
            'historyTable': 'history visited browsing 历史记录 浏览历史',
            'qsTopbarLayout': 'topbar layout deck compact vertical bookmarks bar 顶栏 双层 单行 竖排 书签栏',
            'qsNtWallpaper': 'wallpaper background image gradient blur dim 壁纸 背景 渐变 模糊',
            'qsNtClockToggle': 'clock 24h time 时钟 时间',
            'qsUiFontSansPreset': 'ui font family typography sans mono 字体 界面字体 等宽',
            'qsRadiusScale': 'corner radius sharp pill round 圆角 弧度 胶囊 直角',
            'qsGlassBlur': 'glass blur acrylic translucent opacity 毛玻璃 透明 模糊',
            'qsWinCtrlGroup': 'window controls macos traffic lights incognito accent left right 窗口按钮 红绿灯 无痕颜色 左 右',
            'qsDockPos': 'dock bottom top vertical sidebar auto expand hover rail auto hide 停靠 底部 边栏 悬停 自动隐藏',
            'qsIconStyleGroup': 'icon stroke thin bold mica acrylic backdrop brand name 图标 材质 云母 亚克力 品牌名',
            'selThemeScheduleMode': 'auto theme system schedule day night 自动主题 日夜 跟随系统',
            'gesturesTable': 'mouse gesture right click remap trail color 鼠标手势 右键 轨迹',
            'selectionActionsTable': 'selection popup action context menu deepl chatgpt 划词 右键菜单 快捷按钮',
            'commandChainsTable': 'command chain macro automation ctrl+k pin topbar 命令链 宏 自动化 顶栏按钮',
            'selStartupMode': 'startup session restore urls launch 启动页 恢复会话 固定网址',
            'selNewTabPos': 'tab position close focus mru double click wheel hover 标签位置 关闭焦点 双击 滚轮',
            'btnShowFullUrlToggle': 'address bar full url suggestions lock hint 地址栏 完整网址 搜索建议',
            'webPanelsTable': 'side panel web panel dock left right 侧边栏 固定网页',
            'qsScrollbarStyle': 'scrollbar thin hidden animation speed motion 滚动条 动效速度',
            'qsReaderTheme': 'reader mode sepia paper serif font size width 阅读模式 护眼 衬线 字号 栏宽',
            'qsChromeCss': 'userchrome custom css stylesheet override 自定义样式 全局css 皮肤 主题包',
        };

        let isSettingsSearchActive = false;

        function collectSearchableText(el) {
            let txt = (el.textContent || '').toLowerCase();
            const withIds = el.id ? [el] : [];
            el.querySelectorAll('[id]').forEach((n) => withIds.push(n));
            for (let i = 0; i < withIds.length; i++) {
                const alias = ELEMENT_SEARCH_ALIASES[withIds[i].id];
                if (alias) txt += ' ' + alias;
            }
            return txt;
        }

        function matchesAllTokens(haystack, tokens) {
            for (let i = 0; i < tokens.length; i++) {
                if (!haystack.includes(tokens[i])) return false;
            }
            return true;
        }

        function updateSearchChromeUI(rawQ) {
            const hasQ = Boolean(String(rawQ || '').trim());
            if (settingsSearchKbd) settingsSearchKbd.style.display = hasQ ? 'none' : '';
            if (btnClearSettingsSearch) btnClearSettingsSearch.style.display = hasQ ? 'inline-flex' : 'none';
        }

        function renderSearchQuickSuggestions() {
            if (!settingsSearchQuickChips) return;
            const zh = isZh();
            const suggestions = zh
                ? [
                    ['深色主题', '主题'],
                    ['内存性能', '内存'],
                    ['User-Agent', 'ua'],
                    ['下载路径', '下载'],
                    ['广告拦截', '广告'],
                    ['隐私历史', '历史'],
                    ['快捷键', '快捷键'],
                    ['扩展插件', '扩展'],
                ]
                : [
                    ['Themes', 'theme'],
                    ['RAM & Sleep', 'ram'],
                    ['User-Agent', 'ua'],
                    ['Downloads', 'download'],
                    ['Adblock', 'adblock'],
                    ['History', 'history'],
                    ['Keybinds', 'keybind'],
                    ['Extensions', 'extension'],
                ];
            settingsSearchQuickChips.textContent = '';
            suggestions.forEach(([label, query]) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'preset-chip';
                b.textContent = label;
                b.onclick = () => {
                    if (settingsSearchInp) {
                        settingsSearchInp.value = query;
                        applySettingsSearchFilter(query);
                        settingsSearchInp.focus();
                    }
                };
                settingsSearchQuickChips.appendChild(b);
            });
        }

        function restoreSubPaneSelection(sec) {
            const subTabGroup = sec.querySelector('#studioSubTabs, #extSubTabs');
            if (!subTabGroup) return;
            const activeBtn = subTabGroup.querySelector('.seg-btn.active');
            const activePaneId = activeBtn ? activeBtn.dataset.subpane : '';
            sec.querySelectorAll('.sub-pane').forEach((pane) => {
                pane.classList.toggle('active', pane.id === activePaneId);
            });
        }

        const TRANSIENT_HIDDEN_IDS = new Set(['vaultGenBox', 'vaultEditForm', 'vaultNeverBlock', 'shieldPinPanel']);

        function clearSearchHighlightsAndVisibility() {
            isSettingsSearchActive = false;
            delete document.documentElement.dataset.settingsSearch;
            viewBlocks.forEach((sec) => {
                sec.querySelectorAll('.set-row, .set-block, .set-group-title, .perf-ram-hero, .perf-presets-grid, .mode-cards-stack, .mode-card, #builtinExtensionsList, #keybindsGrid, #builtinKeybindsGrid, #builtinExtensionsList > *, #keybindsGrid > *, #builtinKeybindsGrid > *').forEach((el) => {
                    if (TRANSIENT_HIDDEN_IDS.has(el.id)) return;
                    el.style.display = '';
                    el.classList.remove('search-hit', 'search-hit-flash');
                });
                restoreSubPaneSelection(sec);
            });
            navLinks.forEach((l) => {
                l.classList.remove('search-dim');
                const oldBadge = l.querySelector('.nav-search-badge');
                if (oldBadge) oldBadge.remove();
            });
            if (settingsSearchBanner) settingsSearchBanner.style.display = 'none';
            if (settingsSearchEmpty) settingsSearchEmpty.style.display = 'none';
        }

        function applySettingsSearchFilter(rawQ) {
            const q = String(rawQ || '').trim().toLowerCase();
            const zh = isZh();
            updateSearchChromeUI(q);
            if (!q) {
                clearSearchHighlightsAndVisibility();
                const isStdTier = document.documentElement.dataset.settingsTier !== 'power';
                const activeNav = navLinks.find((l) => l.classList.contains('active'));
                const targetId =
                    activeNav && !(isStdTier && activeNav.classList.contains('geek-only'))
                        ? activeNav.dataset.sec
                        : 'sec-appearance';
                switchSettingsView(targetId || 'sec-appearance', false, true);
                return;
            }

            if (dirtySections && dirtySections.size > 0) {
                Array.from(dirtySections).forEach((id) => renderSectionById(id));
            }
            isSettingsSearchActive = true;
            document.documentElement.dataset.settingsSearch = 'active';
            const isMobilePlat = document.documentElement.dataset.fnxPlatform === 'mobile';
            const tokens = q.split(/\s+/).filter(Boolean);
            let totalMatches = 0;
            let matchedSections = 0;

            viewBlocks.forEach((sec) => {
                if (isMobilePlat && sec.classList.contains('desktop-only-sec')) {
                    sec.classList.remove('active');
                    return;
                }
                const secAliases = SECTION_SEARCH_ALIASES[sec.id] || '';
                const secHeaderTxt = ((sec.querySelector('.sec-header')?.textContent || '') + ' ' + secAliases).toLowerCase();
                const secHeaderHit = matchesAllTokens(secHeaderTxt, tokens);

                // Reset sub-panes first so we can search inside all sub-panes (e.g. Chrome Exts, Cloud, JSON)
                const subPanes = Array.from(sec.querySelectorAll('.sub-pane'));
                let secHits = 0;

                const filterUnitsIn = (rootEl, revealAllIfHeaderHit) => {
                    const units = Array.from(rootEl.children).filter((ch) =>
                        !TRANSIENT_HIDDEN_IDS.has(ch.id) &&
                        !(isMobilePlat && ch.classList.contains('desktop-only-sec')) &&
                        !(!isMobilePlat && ch.classList.contains('mobile-only-sec')) &&
                        (ch.classList.contains('set-row') ||
                        ch.classList.contains('set-block') ||
                        ch.classList.contains('perf-ram-hero') ||
                        ch.classList.contains('perf-presets-grid') ||
                        ch.classList.contains('mode-cards-stack') ||
                        ch.id === 'builtinExtensionsList' ||
                        ch.id === 'keybindsGrid' ||
                        ch.id === 'builtinKeybindsGrid')
                    );
                    let rootHits = 0;
                    units.forEach((u) => {
                        if (u.id === 'builtinExtensionsList' || u.id === 'keybindsGrid' || u.id === 'builtinKeybindsGrid' || u.classList.contains('mode-cards-stack')) {
                            const innerItems = Array.from(u.children);
                            let innerHits = 0;
                            innerItems.forEach((item) => {
                                const hit = revealAllIfHeaderHit || matchesAllTokens(collectSearchableText(item), tokens);
                                item.style.display = hit ? '' : 'none';
                                item.classList.toggle('search-hit', hit && !revealAllIfHeaderHit);
                                if (hit) innerHits++;
                            });
                            u.style.display = innerHits > 0 ? '' : 'none';
                            rootHits += innerHits;
                            return;
                        }
                        const hit = revealAllIfHeaderHit || matchesAllTokens(collectSearchableText(u), tokens);
                        u.style.display = hit ? '' : 'none';
                        u.classList.toggle('search-hit', hit && !revealAllIfHeaderHit);
                        if (hit) rootHits++;
                    });

                    // Hide orphaned .set-group-title headings when none of their following items matched
                    const children = Array.from(rootEl.children);
                    for (let i = 0; i < children.length; i++) {
                        const ch = children[i];
                        if (!ch.classList.contains('set-group-title')) continue;
                        let hasVisibleAfter = false;
                        for (let j = i + 1; j < children.length; j++) {
                            const nxt = children[j];
                            if (nxt.classList.contains('set-group-title')) break;
                            if (
                                nxt.style.display !== 'none' &&
                                !TRANSIENT_HIDDEN_IDS.has(nxt.id) &&
                                !nxt.classList.contains('perf-custom-note') &&
                                !nxt.classList.contains('standard-only-banner') &&
                                !(isMobilePlat && nxt.classList.contains('desktop-only-sec')) &&
                                !(!isMobilePlat && nxt.classList.contains('mobile-only-sec'))
                            ) {
                                hasVisibleAfter = true;
                                break;
                            }
                        }
                        ch.style.display = hasVisibleAfter ? '' : 'none';
                    }
                    return rootHits;
                };

                if (subPanes.length > 0) {
                    subPanes.forEach((pane) => {
                        let pHits = filterUnitsIn(pane, false);
                        if (pHits === 0) {
                            const paneTextHit = matchesAllTokens(collectSearchableText(pane), tokens);
                            if (paneTextHit || secHeaderHit) {
                                pHits = filterUnitsIn(pane, true) || 1;
                            }
                        }
                        pane.classList.toggle('active', pHits > 0);
                        secHits += pHits;
                    });
                } else {
                    secHits = filterUnitsIn(sec, false);
                    if (secHits === 0 && secHeaderHit) {
                        secHits = filterUnitsIn(sec, true) || 1;
                    }
                }

                const matched = secHits > 0;
                sec.classList.toggle('active', matched);
                if (matched) {
                    matchedSections++;
                    totalMatches += secHits;
                }

                const link = navLinks.find((l) => l.dataset.sec === sec.id);
                if (link) {
                    link.classList.toggle('search-dim', !matched);
                    const oldBadge = link.querySelector('.nav-search-badge');
                    if (oldBadge) oldBadge.remove();
                    if (matched) {
                        const badge = document.createElement('span');
                        badge.className = 'nav-search-badge';
                        badge.textContent = String(secHits);
                        link.appendChild(badge);
                    }
                }
            });

            if (settingsSearchBanner && settingsSearchSummary) {
                settingsSearchBanner.style.display = 'flex';
                settingsSearchSummary.textContent = totalMatches > 0
                    ? (zh
                        ? `找到 ${totalMatches} 项匹配设置（分布在 ${matchedSections} 个分区）`
                        : `Found ${totalMatches} matching settings across ${matchedSections} sections`)
                    : (zh ? `未找到与 “${rawQ.trim()}” 相关的设置` : `No settings match "${rawQ.trim()}"`);
            }
            if (btnBannerClearSearch) {
                btnBannerClearSearch.textContent = zh ? '清空搜索 (Esc)' : 'Clear (Esc)';
            }
            if (settingsSearchEmpty) {
                if (totalMatches === 0) {
                    if (settingsSearchEmptyTitle) {
                        settingsSearchEmptyTitle.textContent = zh ? '没有找到匹配的设置项' : 'No matching settings found';
                    }
                    if (settingsSearchEmptyHint) {
                        settingsSearchEmptyHint.textContent = zh
                            ? '试试更短的关键词（支持中英文混合与别名，如：主题、内存、ua、下载、广告、历史、快捷键）'
                            : 'Try shorter keywords (supports English, Chinese & aliases like theme, ram, ua, download, adblock, history).';
                    }
                    renderSearchQuickSuggestions();
                    settingsSearchEmpty.style.display = 'flex';
                } else {
                    settingsSearchEmpty.style.display = 'none';
                }
            }
            const wsEl = document.querySelector('.workspace');
            if (wsEl) wsEl.scrollTop = 0;
        }

        function clearSettingsSearch(refocus) {
            if (settingsSearchInp) {
                settingsSearchInp.value = '';
                applySettingsSearchFilter('');
                if (refocus) settingsSearchInp.focus();
            }
        }

        if (settingsSearchInp) {
            let settingsSearchTimer = null;
            settingsSearchInp.addEventListener('input', () => {
                clearTimeout(settingsSearchTimer);
                const val = settingsSearchInp.value;
                if (!val.trim()) {
                    applySettingsSearchFilter('');
                    return;
                }
                settingsSearchTimer = setTimeout(() => {
                    applySettingsSearchFilter(settingsSearchInp.value);
                }, 110);
            });
            settingsSearchInp.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    clearSettingsSearch(false);
                    settingsSearchInp.blur();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const firstHit = document.querySelector('.sec-block.active .search-hit') ||
                        document.querySelector('.sec-block.active .set-row:not([style*="display: none"])');
                    if (firstHit && typeof firstHit.scrollIntoView === 'function') {
                        firstHit.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        firstHit.classList.add('search-hit-flash');
                        setTimeout(() => firstHit.classList.remove('search-hit-flash'), 900);
                    }
                }
            });
        }
        if (btnClearSettingsSearch) {
            btnClearSettingsSearch.onclick = () => clearSettingsSearch(true);
        }
        if (btnBannerClearSearch) {
            btnBannerClearSearch.onclick = () => clearSettingsSearch(false);
        }
        document.addEventListener('keydown', (e) => {
            if (!settingsSearchInp) return;
            const tag = (e.target && e.target.tagName) || '';
            const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
            if ((e.key === '/' && !inInput && !e.ctrlKey && !e.metaKey && !e.altKey) ||
                ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'f' || e.key === 'F'))) {
                e.preventDefault();
                settingsSearchInp.focus();
                settingsSearchInp.select();
            } else if (e.key === 'Escape' && isSettingsSearchActive && !inInput) {
                e.preventDefault();
                clearSettingsSearch(false);
            }
        });

        function setSettingsTier(tier, silent) {
            const next = tier === 'power' ? 'power' : 'standard';
            document.documentElement.dataset.settingsTier = next;
            try { localStorage.setItem('fynexo_settings_tier', next); } catch (_) {}
            const btnStd = document.getElementById('btnTierStandard');
            const btnPow = document.getElementById('btnTierPower');
            if (btnStd) {
                btnStd.classList.toggle('active', next === 'standard');
                btnStd.setAttribute('aria-selected', next === 'standard' ? 'true' : 'false');
            }
            if (btnPow) {
                btnPow.classList.toggle('active', next === 'power');
                btnPow.setAttribute('aria-selected', next === 'power' ? 'true' : 'false');
            }
            if (next === 'standard') {
                if (isSettingsSearchActive && settingsSearchInp) {
                    settingsSearchInp.value = '';
                    clearSearchHighlightsAndVisibility();
                }
                const activeNav = navLinks.find((l) => l.classList.contains('active'));
                if (activeNav && activeNav.classList.contains('geek-only')) {
                    switchSettingsView('sec-appearance', true);
                }
            }
            applySettingsLocalization();
            if (!silent) {
                showToast(next === 'power'
                    ? (isZh() ? '已切换到极客模式（全部高级自定义已展开）' : 'Switched to Power mode (all advanced controls unlocked)')
                    : (isZh() ? '已切换到简洁模式（仅显示常用设置）' : 'Switched to Standard mode (everyday settings)'));
            }
        }

        const btnTierStdEl = document.getElementById('btnTierStandard');
        const btnTierPowEl = document.getElementById('btnTierPower');
        if (btnTierStdEl) btnTierStdEl.onclick = () => setSettingsTier('standard', false);
        if (btnTierPowEl) btnTierPowEl.onclick = () => setSettingsTier('power', false);
        const tierSwitchEl = document.getElementById('settingsTierSwitcher');
        if (tierSwitchEl) {
            tierSwitchEl.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    const cur = document.documentElement.dataset.settingsTier === 'power' ? 'power' : 'standard';
                    const next = cur === 'power' ? 'standard' : 'power';
                    setSettingsTier(next, false);
                    const focusBtn = next === 'power' ? btnTierPowEl : btnTierStdEl;
                    if (focusBtn && typeof focusBtn.focus === 'function') focusBtn.focus();
                }
            });
        }
        const btnUnlockAppEl = document.getElementById('btnUnlockPowerAppearance');
        const btnUnlockGenEl = document.getElementById('btnUnlockPowerGeneral');
        if (btnUnlockAppEl) btnUnlockAppEl.onclick = () => setSettingsTier('power', false);
        if (btnUnlockGenEl) btnUnlockGenEl.onclick = () => setSettingsTier('power', false);

        (() => {
            let savedTier = 'standard';
            try {
                if (localStorage.getItem('fynexo_settings_tier') === 'power') savedTier = 'power';
            } catch (_) {}
            setSettingsTier(savedTier, true);
        })();

        function switchSettingsView(secId, updateHash, keepSearch) {
            if (!keepSearch && settingsSearchInp && settingsSearchInp.value) {
                const targetDuringSearch = viewBlocks.find((v) => v.id === secId);
                if (targetDuringSearch && targetDuringSearch.classList.contains('active')) {
                    targetDuringSearch.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    navLinks.forEach((l) => l.classList.toggle('active', l.dataset.sec === secId));
                    return;
                }
                settingsSearchInp.value = '';
                updateSearchChromeUI('');
                clearSearchHighlightsAndVisibility();
            }
            const target = viewBlocks.find((v) => v.id === secId) || viewBlocks[0];
            if (!target) return;
            const targetLink = navLinks.find((l) => l.dataset.sec === target.id);
            if (targetLink && targetLink.classList.contains('geek-only') && document.documentElement.dataset.settingsTier !== 'power') {
                setSettingsTier('power', true);
            }
            viewBlocks.forEach(v => v.classList.toggle('active', v === target));
            navLinks.forEach(l => l.classList.toggle('active', l.dataset.sec === target.id));
            const activeLink = navLinks.find(l => l.dataset.sec === target.id);
            if (activeLink && typeof activeLink.scrollIntoView === 'function') {
                try {
                    activeLink.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                } catch (_) {}
            }
            window.scrollTo(0, 0);
            const wsEl = document.querySelector('.workspace');
            if (wsEl) wsEl.scrollTop = 0;
            if (typeof flushDirtySettingsSection === 'function') {
                flushDirtySettingsSection(target.id);
            }
            if (target.id === 'sec-performance') {
                sendIpc({ type: 'GET_RESOURCE_USAGE' });
            } else if (target.id === 'sec-passwords') {
                sendIpc({ type: 'VAULT_LIST' });
            } else if (target.id === 'sec-privacy' && !isMobileHostPage && !browsersAutoScanned) {
                browsersAutoScanned = true;
                sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
            }
            if (updateHash && history && history.replaceState) {
                history.replaceState(null, '', '#' + target.id);
            }
        }

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                if (link.dataset.sec) switchSettingsView(link.dataset.sec, true);
            });
        });

        const isMobileHostPage = document.documentElement.dataset.fnxPlatform === 'mobile';
        const isSectionAllowed = (secId) => {
            const target = viewBlocks.find(v => v.id === secId);
            if (!target) return false;
            if (isMobileHostPage && target.classList.contains('desktop-only-sec')) return false;
            return true;
        };
        const rawHash = (location.hash || '').replace(/^#/, '');
        const initialHash = rawHash === 'pane-siterules' ? 'sec-extensions' : rawHash;
        if (initialHash && isSectionAllowed(initialHash)) {
            switchSettingsView(initialHash, false);
        } else {
            switchSettingsView('sec-appearance', false);
        }

        window.addEventListener('hashchange', () => {
            const h = (location.hash || '').replace(/^#/, '');
            const mapped = h === 'pane-siterules' ? 'sec-extensions' : h;
            if (mapped && isSectionAllowed(mapped)) {
                switchSettingsView(mapped, false);
            }
        });

        function bindSubTabSwitcher(groupId) {
            const grp = document.getElementById(groupId);
            if (!grp) return;
            const btns = Array.from(grp.querySelectorAll('.seg-btn'));
            btns.forEach(btn => {
                btn.onclick = () => {
                    btns.forEach(b => b.classList.toggle('active', b === btn));
                    btns.forEach(b => {
                        const pane = document.getElementById(b.dataset.subpane);
                        if (pane) pane.classList.toggle('active', b === btn);
                    });
                };
            });
        }
        bindSubTabSwitcher('extSubTabs');
        bindSubTabSwitcher('studioSubTabs');

        const cloudTabBtn = document.querySelector('#extSubTabs .seg-btn[data-subpane="pane-ext-cloud"]');
        if (cloudTabBtn) {
            cloudTabBtn.addEventListener('click', () => {
                syncCloudConfigInputs();
                if (!cloudLoadedOnce) fetchCloudCatalog(false);
            });
        }
        document.getElementById('btnToggleCloudCfg').onclick = () => {
            syncCloudConfigInputs();
            document.getElementById('cloudConfigCard').classList.toggle('open');
        };
        document.getElementById('btnSaveCloudCfg').onclick = () => {
            const url = document.getElementById('inputSupabaseUrl').value.trim().replace(/\/+$/, '');
            const anonKey = document.getElementById('inputSupabaseKey').value.trim();
            const schema = (document.getElementById('inputSupabaseSchema')?.value || '').trim() || 'public';
            const table = (document.getElementById('inputSupabaseTable')?.value || '').trim() || 'extensions';
            try {
                localStorage.setItem(SUPABASE_STORAGE_KEY, JSON.stringify({ url, anonKey, schema, table }));
            } catch (_) {}
            document.getElementById('cloudConfigCard').classList.remove('open');
            fetchCloudCatalog(true);
        };
        document.getElementById('btnCloudUpload').onclick = () => openPublishPanel(null);
        document.getElementById('btnSubmitPublish').onclick = () => submitPublishedExtension();
        document.getElementById('btnCancelPublish').onclick = () => {
            document.getElementById('publishExtPanel').classList.remove('open');
        };
        ['pubExtDomain', 'pubExtCss', 'pubExtJs'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', () => {
                    if (id === 'pubExtJs') {
                        autofillFromUserscript(el.value, {
                            nameEl: document.getElementById('pubExtName'),
                            domainEl: document.getElementById('pubExtDomain'),
                            authorEl: document.getElementById('pubExtAuthor'),
                            descEl: document.getElementById('pubExtDesc')
                        });
                    }
                    updatePublishAuditPreview();
                });
            }
        });
        document.getElementById('btnInspClose').onclick = () => {
            document.getElementById('cloudInspectorPanel').classList.remove('open');
        };
        document.getElementById('btnRefreshCloud').onclick = () => fetchCloudCatalog(true);
        document.getElementById('inputCloudSearch').oninput = () => renderCloudExtensions();
        document.getElementById('selectCloudCategory').onchange = () => renderCloudExtensions();

        document.getElementById('btnAddModeProfile').onclick = () => {
            const profiles = ensureModeProfilesList();
            const zh = isZh();
            const n = profiles.length + 1;
            const slug = 'custom-' + (Date.now() % 10000);
            profiles.push({
                id: slug,
                name_zh: `自定义模式 ${n}`,
                name_en: `Custom Mode ${n}`,
                icon: 'bolt',
                auto_domains: [],
                adblock: true,
                force_dark: false,
                ext_side_panel: false,
                ext_reader_mode: false,
                ext_yt_ad_skipper: false,
                ext_gh_harmonizer: false,
                ext_media_booster: false,
                ext_userscript_engine: true,
                ext_mouse_gestures: true,
                dev_drawer_access: true,
                fps_hud: false,
                theme: '',
                layout: ''
            });
            if (!expandedModeIds) expandedModeIds = new Set();
            expandedModeIds.add(slug);
            renderModeProfilesSection();
            saveConfig(zh ? '已新建自定义场景模式' : 'Created new mode profile');
        };
        document.getElementById('btnResetModeProfiles').onclick = () => {
            const defs = typeof DEFAULT_MODE_PROFILES !== 'undefined' ? DEFAULT_MODE_PROFILES : [];
            config.mode_profiles = JSON.parse(JSON.stringify(defs));
            config.active_mode = 'auto';
            expandedModeIds = null;
            renderModeProfilesSection();
            saveConfig(isZh() ? '已恢复默认场景模式配置' : 'Reset mode profiles to defaults');
        };

        let workspaces = Array.isArray(boot.workspaces) ? boot.workspaces : [];
        function formatWorkspaceTime(tsSec) {
            const sec = Number(tsSec) || 0;
            if (!sec) return '';
            const zh = isZh();
            const diff = Math.max(0, Math.floor(Date.now() / 1000) - sec);
            if (diff < 60) return zh ? '刚刚保存' : 'just now';
            if (diff < 3600) {
                const m = Math.floor(diff / 60);
                return zh ? `${m} 分钟前` : `${m}m ago`;
            }
            if (diff < 86400) {
                const h = Math.floor(diff / 3600);
                return zh ? `${h} 小时前` : `${h}h ago`;
            }
            const d = new Date(sec * 1000);
            return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
        function syncSaveWorkspaceBtn() {
            const saveBtn = document.getElementById('btnSaveWorkspace');
            const inp = document.getElementById('inputWsName');
            if (!saveBtn || !inp) return;
            const zh = isZh();
            const typed = inp.value.trim();
            const willOverwrite = !!typed && workspaces.some((w) => w && w.name === typed);
            saveBtn.textContent = willOverwrite
                ? (zh ? '覆盖已有快照' : 'Overwrite snapshot')
                : (zh ? '保存当前标签页' : 'Save current tabs');
            saveBtn.style.borderColor = willOverwrite ? 'var(--fnx-accent)' : '';
            saveBtn.style.color = willOverwrite ? 'var(--fnx-accent)' : '';
        }
        function renderWorkspacesTable() {
            const zh = isZh();
            const box = document.getElementById('workspacesTable');
            if (!box) return;
            setPlainRowI18n(document.getElementById('lblWorkspaces'), '标签页工作区快照', 'Workspace snapshots');
            setPlainRowI18n(document.getElementById('hintWorkspaces'), '把当前所有标签页保存为命名快照，随时一键恢复；使用同名保存会覆盖更新旧快照。', 'Save all open tabs as a named snapshot and restore anytime (same name overwrites).');
            const inp = document.getElementById('inputWsName');
            if (inp) inp.placeholder = zh ? '快照名称…' : 'Snapshot name...';
            syncSaveWorkspaceBtn();
            box.textContent = '';
            if (!workspaces.length) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.textContent = zh ? '暂无快照' : 'No snapshots yet';
                box.appendChild(empty);
                return;
            }
            workspaces.forEach((w) => {
                if (!w || !w.name) return;
                const row = document.createElement('div');
                row.className = 'rc-row';
                const nm = document.createElement('span');
                nm.className = 'rc-cell';
                nm.style.flex = '1';
                const count = Array.isArray(w.tabs) ? w.tabs.length : 0;
                const tsLabel = formatWorkspaceTime(w.updated_at);
                nm.textContent = w.name + '  ·  ' + count + (zh ? ' 个标签页' : ' tabs') + (tsLabel ? '  ·  ' + tsLabel : '');
                if (w.updated_at) {
                    nm.title = new Date(w.updated_at * 1000).toLocaleString();
                }
                const restore = document.createElement('button');
                restore.type = 'button';
                restore.className = 'action-btn compact';
                restore.textContent = zh ? '恢复' : 'Restore';
                restore.onclick = () => sendIpc({ type: 'LOAD_WORKSPACE', name: w.name });
                const del = document.createElement('button');
                del.type = 'button';
                del.className = 'action-btn compact';
                del.textContent = zh ? '删除' : 'Delete';
                del.onclick = () => sendIpc({ type: 'DELETE_WORKSPACE', name: w.name });
                row.appendChild(nm);
                row.appendChild(restore);
                row.appendChild(del);
                box.appendChild(row);
            });
        }
        (function () {
            const saveBtn = document.getElementById('btnSaveWorkspace');
            const inp = document.getElementById('inputWsName');
            if (!saveBtn || !inp) return;
            const doSave = () => {
                const name = inp.value.trim();
                if (!name) return;
                sendIpc({ type: 'SAVE_WORKSPACE', name: name });
                inp.value = '';
                syncSaveWorkspaceBtn();
            };
            saveBtn.onclick = doSave;
            inp.addEventListener('input', syncSaveWorkspaceBtn);
            inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doSave(); } };
        })();
        function renderHistoryTable() {
            const zh = isZh();
            const box = document.getElementById('historyTable');
            if (!box) return;
            setPlainRowI18n(document.getElementById('lblHistoryManager'), '浏览历史管理', 'Browsing History');
            setPlainRowI18n(document.getElementById('hintHistoryManager'), '支持按标题或网址搜索历史记录、在新标签中打开，或单独删除某一条。', 'Search visited pages, reopen in a new tab, or remove individual items.');
            const inp = document.getElementById('inputHistorySearch');
            if (inp) inp.placeholder = zh ? '搜索历史记录（标题或网址）…' : 'Search history...';
            const q = String(inp ? inp.value : '').trim().toLowerCase();
            box.textContent = '';

            const filtered = historyEntries.filter((h) => {
                if (!h || !h.url) return false;
                if (!q) return true;
                return String(h.title || '').toLowerCase().includes(q) || String(h.url || '').toLowerCase().includes(q);
            });
            if (!filtered.length) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = q
                    ? (zh ? '没有匹配的历史记录' : 'No matching history entries')
                    : (zh ? '暂无浏览历史记录' : 'No browsing history recorded yet');
                box.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            filtered.slice(0, 120).forEach((item) => {
                const row = document.createElement('div');
                row.className = 'rc-row';
                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const titleEl = document.createElement('span');
                titleEl.className = 'rc-name';
                titleEl.textContent = item.title || item.url;
                titleEl.title = item.title || item.url;
                const urlEl = document.createElement('span');
                urlEl.className = 'rc-url mono';
                urlEl.textContent = item.url;
                urlEl.title = item.url;
                mid.appendChild(titleEl);
                mid.appendChild(urlEl);

                const right = document.createElement('div');
                right.className = 'rc-right';

                const metaEl = document.createElement('span');
                metaEl.className = 'set-hint mono';
                metaEl.style.fontSize = '10.5px';
                metaEl.style.whiteSpace = 'nowrap';
                const tStr = formatWorkspaceTime(item.visited_at);
                const vStr = (item.visits && item.visits > 1) ? `${item.visits}×` : '';
                metaEl.textContent = [vStr, tStr].filter(Boolean).join(' · ');

                const openBtn = document.createElement('button');
                openBtn.type = 'button';
                openBtn.className = 'action-btn compact';
                openBtn.textContent = zh ? '打开' : 'Open';
                openBtn.onclick = () => sendIpc({ type: 'NEW_TAB', url: item.url });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'rc-del';
                delBtn.title = zh ? '删除此条记录' : 'Remove history entry';
                delBtn.textContent = '×';
                delBtn.onclick = () => {
                    historyEntries = historyEntries.filter((x) => x.url !== item.url);
                    historyCount = historyEntries.length;
                    renderHistoryTable();
                    syncFormControls();
                    sendIpc({ type: 'DELETE_HISTORY_ITEM', url: item.url });
                };

                if (metaEl.textContent) right.appendChild(metaEl);
                right.appendChild(openBtn);
                right.appendChild(delBtn);

                row.appendChild(mid);
                row.appendChild(right);
                frag.appendChild(row);
            });
            box.appendChild(frag);
        }
        const historySearchInp = document.getElementById('inputHistorySearch');
        if (historySearchInp) {
            let histSearchTimer = null;
            historySearchInp.addEventListener('input', () => {
                if (histSearchTimer) {
                    clearTimeout(histSearchTimer);
                    histSearchTimer = null;
                }
                if (!historySearchInp.value) {
                    renderHistoryTable();
                    return;
                }
                histSearchTimer = setTimeout(() => {
                    histSearchTimer = null;
                    renderHistoryTable();
                }, 120);
            });
        }

        function renderProfilesTable() {
            const zh = isZh();
            const box = document.getElementById('profilesTable');
            if (!box) return;
            setPlainRowI18n(document.getElementById('lblProfiles'), '多账户配置文件 (Profiles)', 'Browser profiles');
            setPlainRowI18n(document.getElementById('hintProfiles'), '为工作、个人或测试创建独立配置文件，完全隔离 Cookie、历史记录、插件和书签。', 'Separate cookies, history, extensions, and bookmarks for Work, Personal, or Testing.');
            const inp = document.getElementById('inputProfileName');
            if (inp) inp.placeholder = zh ? '新配置名称（如：工作、个人）…' : 'Profile name (e.g. Work)...';
            const btnCreate = document.getElementById('btnCreateProfile');
            if (btnCreate) btnCreate.textContent = zh ? '+ 新建配置' : '+ New profile';
            box.textContent = '';

            const list = Array.isArray(browserProfiles) && browserProfiles.length
                ? browserProfiles
                : [{ id: 'default', name: zh ? '默认配置' : 'Default', color: '#7C86FF' }];
            list.forEach((p) => {
                if (!p || !p.id) return;
                const isCur = p.id === activeProfileId;
                const row = document.createElement('div');
                row.className = 'rc-row';

                const dot = document.createElement('span');
                dot.style.cssText = 'width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; background: ' + (p.color || '#7C86FF') + ';';

                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const nm = document.createElement('span');
                nm.className = 'rc-name';
                nm.textContent = p.name || p.id;
                mid.appendChild(nm);
                if (isCur) {
                    const curTag = document.createElement('span');
                    curTag.className = 'ext-mem-tag on';
                    curTag.style.marginLeft = '6px';
                    curTag.textContent = zh ? '当前窗口' : 'Active';
                    mid.appendChild(curTag);
                }

                row.appendChild(dot);
                row.appendChild(mid);

                const launchBtn = document.createElement('button');
                launchBtn.type = 'button';
                launchBtn.className = 'action-btn compact';
                launchBtn.textContent = zh ? '新窗口打开' : 'Open window';
                launchBtn.onclick = () => sendIpc({ type: 'LAUNCH_PROFILE', id: p.id });
                row.appendChild(launchBtn);

                if (p.id !== 'default' && !isCur) {
                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'action-btn compact';
                    delBtn.textContent = zh ? '删除' : 'Delete';
                    delBtn.onclick = () => sendIpc({ type: 'DELETE_PROFILE', id: p.id });
                    row.appendChild(delBtn);
                }
                box.appendChild(row);
            });
        }
        (function () {
            const btn = document.getElementById('btnCreateProfile');
            const inp = document.getElementById('inputProfileName');
            if (!btn || !inp) return;
            const doCreate = () => {
                const name = inp.value.trim();
                if (!name) return;
                sendIpc({ type: 'CREATE_PROFILE', name: name });
                inp.value = '';
            };
            btn.onclick = doCreate;
            inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doCreate(); } };
        })();

        function renderSitePermissionsTable() {
            const zh = isZh();
            const box = document.getElementById('sitePermissionsTable');
            if (!box) return;
            setPlainRowI18n(document.getElementById('lblSitePermissions'), '网站权限管理', 'Site permissions');
            setPlainRowI18n(document.getElementById('hintSitePermissions'), '管理各个网站已保存的摄像头、麦克风、位置、通知与剪贴板授权策略。', 'Manage per-site Camera, Microphone, Location, Notifications, and Clipboard overrides.');
            const clearAllBtn = document.getElementById('btnClearAllPerms');
            if (clearAllBtn) clearAllBtn.textContent = zh ? '全部重置' : 'Reset all';
            box.textContent = '';

            const origins = Object.keys(sitePermissions || {}).sort();
            if (!origins.length) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.style.borderBottom = 'none';
                empty.textContent = zh ? '暂无已自定义的网站权限（默认每次询问）。' : 'No custom site permissions saved (all sites ask by default).';
                box.appendChild(empty);
                return;
            }
            const kindLabels = zh
                ? { camera: '摄像头', microphone: '麦克风', geolocation: '位置', notifications: '通知', clipboard: '剪贴板' }
                : { camera: 'Camera', microphone: 'Mic', geolocation: 'Location', notifications: 'Notifications', clipboard: 'Clipboard' };
            origins.forEach((origin) => {
                const perms = sitePermissions[origin] || {};
                const keys = Object.keys(perms);
                if (!keys.length) return;
                const row = document.createElement('div');
                row.className = 'rc-row';
                const mid = document.createElement('div');
                mid.className = 'rc-mid';
                const origEl = document.createElement('span');
                origEl.className = 'rc-name mono';
                origEl.textContent = origin;
                const detailEl = document.createElement('span');
                detailEl.className = 'rc-tpl';
                detailEl.textContent = keys.map((k) => {
                    const st = perms[k] === 'allow' ? (zh ? '允许' : 'Allow') : (zh ? '拒绝' : 'Block');
                    return (kindLabels[k] || k) + ': ' + st;
                }).join(' · ');
                mid.appendChild(origEl);
                mid.appendChild(detailEl);

                const resetBtn = document.createElement('button');
                resetBtn.type = 'button';
                resetBtn.className = 'action-btn compact';
                resetBtn.textContent = zh ? '重置' : 'Reset';
                resetBtn.onclick = () => sendIpc({ type: 'CLEAR_SITE_PERMISSIONS', origin: origin });

                row.appendChild(mid);
                row.appendChild(resetBtn);
                box.appendChild(row);
            });
        }
        bindTwoClickConfirm('btnClearAllPerms', () => sendIpc({ type: 'CLEAR_SITE_PERMISSIONS' }));

        // =========================================================================
        // Adblock Subscriptions, Cosmetic Rules, Password Vault & Browser Migration
        // =========================================================================
        const btnUpdSubsEl = document.getElementById('btnUpdateAdblockSubs');
        if (btnUpdSubsEl) {
            btnUpdSubsEl.onclick = () => sendIpc({ type: 'ADBLOCK_UPDATE_SUBSCRIPTIONS' });
        }
        const btnAddCustomSubEl = document.getElementById('btnAddCustomSub');
        if (btnAddCustomSubEl) {
            btnAddCustomSubEl.onclick = () => {
                const nameEl = document.getElementById('inputCustomSubName');
                const urlEl = document.getElementById('inputCustomSubUrl');
                const kindEl = document.getElementById('selCustomSubKind');
                const url = urlEl ? urlEl.value.trim() : '';
                const name = nameEl ? nameEl.value.trim() : '';
                const kind = kindEl ? kindEl.value : 'adblock';
                if (!url) return;
                sendIpc({ type: 'ADBLOCK_ADD_SUBSCRIPTION', name, url, kind });
                if (nameEl) nameEl.value = '';
                if (urlEl) urlEl.value = '';
            };
        }

        function renderShieldPinUI() {
            const zh = isZh();
            const lbl = document.getElementById('lblShieldPin');
            const hint = document.getElementById('hintShieldPin');
            const badge = document.getElementById('badgeShieldPinStatus');
            const btnSet = document.getElementById('btnShieldPinOpenSet');
            const btnUnlock = document.getElementById('btnShieldPinOpenUnlock');
            const btnLock = document.getElementById('btnShieldPinLockNow');
            const btnRemove = document.getElementById('btnShieldPinRemove');
            const panel = document.getElementById('shieldPinPanel');
            const inp1 = document.getElementById('inputShieldPin1');
            const inp2 = document.getElementById('inputShieldPin2');
            const btnSub = document.getElementById('btnShieldPinSubmit');
            const btnCan = document.getElementById('btnShieldPinCancel');
            if (!badge || !btnSet) return;

            if (lbl) lbl.textContent = zh ? '安全过滤 PIN 密码锁（可选防误改）' : 'Shield Safety PIN Lock (Optional)';
            if (hint) {
                hint.textContent = zh
                    ? '启用后，修改内容过滤档位、移除站点黑名单、添加 18+ 白名单或关闭赌博/18+ 社区库均需先验证 PIN（使用 PBKDF2-SHA256 哈希本地保存）。'
                    : 'When enabled, changing Content Filter mode, removing blacklisted sites, or disabling gambling/18+ lists requires verifying your PIN (salted PBKDF2-SHA256).';
            }
            if (!shieldPinSet) {
                badge.textContent = zh ? '未启用' : 'Off';
                badge.style.color = '';
                badge.style.borderColor = '';
                btnSet.style.display = '';
                btnSet.textContent = zh ? '设置 PIN 锁' : 'Set PIN';
                if (btnUnlock) btnUnlock.style.display = 'none';
                if (btnLock) btnLock.style.display = 'none';
                if (btnRemove) btnRemove.style.display = 'none';
            } else if (!shieldPinUnlocked) {
                badge.textContent = zh ? '已锁定' : 'Locked';
                badge.style.color = '#fbbf24';
                badge.style.borderColor = 'rgba(251,191,36,0.45)';
                btnSet.style.display = 'none';
                if (btnUnlock) {
                    btnUnlock.style.display = '';
                    btnUnlock.textContent = zh ? '输入 PIN 解锁' : 'Unlock PIN';
                }
                if (btnLock) btnLock.style.display = 'none';
                if (btnRemove) btnRemove.style.display = 'none';
            } else {
                badge.textContent = zh ? '已临时解锁（5 分钟）' : 'Unlocked (5m)';
                badge.style.color = '#34d399';
                badge.style.borderColor = 'rgba(52,211,153,0.45)';
                btnSet.style.display = '';
                btnSet.textContent = zh ? '修改 PIN' : 'Change PIN';
                if (btnUnlock) btnUnlock.style.display = 'none';
                if (btnLock) {
                    btnLock.style.display = '';
                    btnLock.textContent = zh ? '立即锁定' : 'Lock now';
                }
                if (btnRemove) {
                    btnRemove.style.display = '';
                    btnRemove.textContent = zh ? '移除 PIN 锁' : 'Remove PIN';
                }
            }
            if (panel) {
                panel.style.display = shieldPinPanelMode ? 'block' : 'none';
                if (inp1) {
                    inp1.placeholder = shieldPinPanelMode === 'unlock'
                        ? (zh ? '输入当前 PIN' : 'Enter current PIN')
                        : (zh ? '设置 4–12 位数字或字母' : 'New 4–12 char PIN');
                }
                if (inp2) {
                    inp2.style.display = shieldPinPanelMode === 'set' ? '' : 'none';
                    inp2.placeholder = zh ? '再次确认 PIN' : 'Confirm PIN';
                }
                if (btnSub) {
                    btnSub.textContent = shieldPinPanelMode === 'unlock'
                        ? (zh ? '验证解锁' : 'Unlock')
                        : (zh ? '保存并锁定' : 'Save & Lock');
                }
                if (btnCan) btnCan.textContent = zh ? '取消' : 'Cancel';
            }
        }
        (function wireShieldPinControls() {
            const btnSet = document.getElementById('btnShieldPinOpenSet');
            const btnUnlock = document.getElementById('btnShieldPinOpenUnlock');
            const btnLock = document.getElementById('btnShieldPinLockNow');
            const btnRemove = document.getElementById('btnShieldPinRemove');
            const inp1 = document.getElementById('inputShieldPin1');
            const inp2 = document.getElementById('inputShieldPin2');
            const btnSub = document.getElementById('btnShieldPinSubmit');
            const btnCan = document.getElementById('btnShieldPinCancel');
            const closePanel = () => {
                shieldPinPanelMode = '';
                if (inp1) inp1.value = '';
                if (inp2) inp2.value = '';
                renderShieldPinUI();
            };
            if (btnSet) {
                btnSet.onclick = () => {
                    shieldPinPanelMode = 'set';
                    renderShieldPinUI();
                    if (inp1) inp1.focus();
                };
            }
            if (btnUnlock) {
                btnUnlock.onclick = () => {
                    shieldPinPanelMode = 'unlock';
                    renderShieldPinUI();
                    if (inp1) inp1.focus();
                };
            }
            if (btnLock) {
                btnLock.onclick = () => {
                    closePanel();
                    sendIpc({ type: 'SHIELD_LOCK_PIN' });
                };
            }
            if (btnRemove) {
                btnRemove.onclick = () => {
                    closePanel();
                    sendIpc({ type: 'SHIELD_REMOVE_PIN' });
                };
            }
            if (btnCan) btnCan.onclick = closePanel;
            const submitPin = () => {
                const zh = isZh();
                const p1 = inp1 ? inp1.value.trim() : '';
                if (shieldPinPanelMode === 'unlock') {
                    if (!p1) return showToast(zh ? '请输入 PIN' : 'Enter PIN');
                    sendIpc({ type: 'SHIELD_VERIFY_PIN', pin: p1 });
                    closePanel();
                } else if (shieldPinPanelMode === 'set') {
                    const p2 = inp2 ? inp2.value.trim() : '';
                    if (p1.length < 4 || p1.length > 12 || !/^[a-zA-Z0-9]+$/.test(p1)) {
                        return showToast(zh ? 'PIN 需为 4–12 位数字或字母' : 'PIN must be 4–12 alphanumeric chars');
                    }
                    if (p1 !== p2) {
                        return showToast(zh ? '两次输入的 PIN 不一致' : 'PIN confirmation does not match');
                    }
                    sendIpc({ type: 'SHIELD_SET_PIN', pin: p1 });
                    closePanel();
                }
            };
            if (btnSub) btnSub.onclick = submitPin;
            [inp1, inp2].forEach((el) => {
                if (el) {
                    el.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            submitPin();
                        } else if (e.key === 'Escape') {
                            closePanel();
                        }
                    });
                }
            });
        })();
        const btnAddCosEl = document.getElementById('btnAddCosmeticRule');
        if (btnAddCosEl) {
            btnAddCosEl.onclick = () => {
                const inp = document.getElementById('inputCosmeticRule');
                const raw = inp ? inp.value.trim() : '';
                if (!raw) return;
                const parts = raw.split('##');
                const host = parts.length > 1 ? parts[0].trim() : '';
                const selector = parts.length > 1 ? parts.slice(1).join('##').trim() : raw;
                sendIpc({ type: 'ADBLOCK_ADD_COSMETIC_RULE', host, selector });
                if (inp) inp.value = '';
            };
        }

        function updateVaultNavBadge() {
            const b = document.getElementById('vaultNavCount');
            if (b) b.textContent = String(vaultLoadedOnce ? vaultEntries.length : vaultCount);
        }

        function renderVaultSection() {
            const zh = isZh();
            updateVaultNavBadge();
            const setTxt = (id, zhT, enT) => {
                const el = document.getElementById(id);
                if (el) el.textContent = zh ? zhT : enT;
            };
            setTxt('btnImportVaultCsv', '导入 CSV', 'Import CSV');
            setTxt('btnExportVaultCsv', '导出 CSV', 'Export CSV');
            setTxt('btnVaultAddOpen', '+ 添加密码', '+ Add login');
            setTxt('btnVaultGenOpen', '生成强密码', 'Generate password');
            setTxt('btnVaultGenRefresh', '换一个', 'Regenerate');
            setTxt('btnVaultGenCopy', '复制', 'Copy');
            setTxt('btnVaultFillGen', '随机生成', 'Gen');
            const togglePassBtn = document.getElementById('btnVaultTogglePass');
            const vaultPassInp = document.getElementById('inputVaultPass');
            if (togglePassBtn && vaultPassInp) {
                togglePassBtn.textContent = vaultPassInp.type === 'text' ? (zh ? '隐藏' : 'Hide') : (zh ? '显示' : 'Show');
            }
            setTxt('lblVaultSite', '网站地址或域名', 'Website URL or domain');
            setTxt('lblVaultTitle', '名称（可选）', 'Title (optional)');
            setTxt('lblVaultUser', '用户名 / 邮箱', 'Username / Email');
            setTxt('lblVaultPass', '密码', 'Password');
            setTxt('lblVaultNote', '备注（可选）', 'Note (optional)');
            setTxt('btnVaultCancel', '取消', 'Cancel');
            setTxt('btnVaultSave', '加密保存', 'Save login');
            setTxt('lblVaultNever', '永不保存密码的站点', 'Never save passwords for these sites');
            setTxt('hintVaultNever', '以下域名登录时不会再弹出密码保存提示。', 'Fynexo will not offer to save passwords on these domains.');
            const srch = document.getElementById('inputVaultSearch');
            if (srch) srch.placeholder = zh ? '搜索已保存的网站、用户名或备注...' : 'Search saved websites, usernames, or notes...';

            const box = document.getElementById('vaultEntriesList');
            if (box) {
                box.textContent = '';
                const q = srch ? srch.value.trim().toLowerCase() : '';
                const filtered = vaultEntries.filter((e) => {
                    if (!q) return true;
                    return (
                        String(e.host || '').toLowerCase().includes(q) ||
                        String(e.title || '').toLowerCase().includes(q) ||
                        String(e.username || '').toLowerCase().includes(q) ||
                        String(e.note || '').toLowerCase().includes(q)
                    );
                });
                if (!filtered.length) {
                    const empty = document.createElement('div');
                    empty.className = 'rc-row-empty';
                    empty.textContent = q
                        ? (zh ? '未找到匹配的密码记录。' : 'No matching password entries.')
                        : (zh ? '密码库为空。登录网页时可一键加密保存，或点击右上角「导入 CSV」从 Chrome / Edge 迁入。' : 'Vault is empty. Save logins while browsing, or click "Import CSV" to migrate from Chrome / Edge.');
                    box.appendChild(empty);
                } else {
                    const frag = document.createDocumentFragment();
                    filtered.forEach((entry) => {
                        const row = document.createElement('div');
                        row.className = 'rc-row';
                        row.style.cssText = 'gap:10px;align-items:center;flex-wrap:wrap;';
                        const info = document.createElement('div');
                        info.style.cssText = 'flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px;';
                        const top = document.createElement('div');
                        top.style.cssText = 'font-size:12.5px;font-weight:600;color:var(--fnx-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        top.textContent = (entry.title && entry.title !== entry.host)
                            ? `${entry.title} (${entry.host})`
                            : entry.host;
                        const sub = document.createElement('div');
                        sub.className = 'mono';
                        sub.style.cssText = 'font-size:11.5px;color:var(--fnx-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                        sub.textContent = (entry.username || (zh ? '(无用户名)' : '(no username)')) + (entry.note ? ' · ' + entry.note : '');
                        const pwPreview = document.createElement('div');
                        pwPreview.className = 'mono';
                        pwPreview.style.cssText = 'font-size:11.5px;color:var(--fnx-secondary);letter-spacing:0.04em;';
                        let revealed = false;
                        pwPreview.textContent = '••••••••••••';
                        info.append(top, sub, pwPreview);

                        const actions = document.createElement('div');
                        actions.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;';

                        const mkBtn = (label, cls, fn) => {
                            const b = document.createElement('button');
                            b.type = 'button';
                            b.className = cls || 'action-btn compact';
                            b.textContent = label;
                            b.onclick = fn;
                            return b;
                        };
                        const withVaultBiometric = (purposeZh, purposeEn, action) => {
                            if (config.biometric_lock && typeof window.__fynexo_request_biometric__ === 'function') {
                                window.__fynexo_request_biometric__(zh ? purposeZh : purposeEn, action);
                            } else {
                                action();
                            }
                        };
                        const revBtn = mkBtn(zh ? '显示' : 'Show', 'action-btn compact', () => {
                            if (revealed) {
                                revealed = false;
                                pwPreview.textContent = '••••••••••••';
                                revBtn.textContent = zh ? '显示' : 'Show';
                                return;
                            }
                            withVaultBiometric('验证以查看明文密码', 'Verify to reveal password', () => {
                                revealed = true;
                                pwPreview.textContent = entry.password;
                                revBtn.textContent = zh ? '隐藏' : 'Hide';
                            });
                        });
                        const copyUBtn = mkBtn(zh ? '复制账号' : 'User', 'action-btn compact', () => {
                            if (navigator.clipboard && entry.username) {
                                navigator.clipboard.writeText(entry.username).then(() => showToast(zh ? '已复制用户名' : 'Username copied')).catch(() => {});
                            }
                        });
                        const copyPBtn = mkBtn(zh ? '复制密码' : 'Pass', 'action-btn compact', () => {
                            if (navigator.clipboard && entry.password) {
                                withVaultBiometric('验证以复制密码', 'Verify to copy password', () => {
                                    navigator.clipboard.writeText(entry.password).then(() => {
                                        scheduleVaultClipboardClear(entry.password);
                                        showToast(zh ? '已复制密码（30 秒后自动清空剪贴板）' : 'Password copied (clipboard clears in 30s)');
                                    }).catch(() => {});
                                });
                            }
                        });
                        const editBtn = mkBtn(zh ? '编辑' : 'Edit', 'action-btn compact', () => openVaultForm(entry));
                        let delArmed = false;
                        let delArmTimer = null;
                        const delBtn = mkBtn('×', 'rc-del', () => {
                            if (!delArmed) {
                                delArmed = true;
                                delBtn.textContent = zh ? '确认?' : 'Sure?';
                                delBtn.style.width = 'auto';
                                delBtn.style.padding = '0 6px';
                                delArmTimer = setTimeout(() => {
                                    delArmed = false;
                                    delBtn.textContent = '×';
                                    delBtn.style.width = '';
                                    delBtn.style.padding = '';
                                }, 3500);
                                return;
                            }
                            if (delArmTimer) clearTimeout(delArmTimer);
                            sendIpc({ type: 'VAULT_DELETE', id: entry.id });
                        });
                        actions.append(revBtn, copyUBtn, copyPBtn, editBtn, delBtn);
                        row.append(info, actions);
                        frag.appendChild(row);
                    });
                    box.appendChild(frag);
                }
            }

            const neverWrap = document.getElementById('vaultNeverBlock');
            const neverBox = document.getElementById('vaultNeverList');
            if (neverWrap && neverBox) {
                neverWrap.style.display = vaultNeverHosts.length > 0 ? 'block' : 'none';
                renderDomainTable('vaultNeverList', vaultNeverHosts, '', (host) => {
                    sendIpc({ type: 'VAULT_REMOVE_NEVER_HOST', host });
                });
            }
        }

        let vaultClipClearTimer = null;
        function scheduleVaultClipboardClear(secretValue) {
            if (vaultClipClearTimer) clearTimeout(vaultClipClearTimer);
            vaultClipClearTimer = setTimeout(() => {
                vaultClipClearTimer = null;
                if (!navigator.clipboard) return;
                if (typeof navigator.clipboard.readText === 'function') {
                    navigator.clipboard.readText().then((cur) => {
                        if (cur === secretValue) navigator.clipboard.writeText('').catch(() => {});
                    }).catch(() => {
                        navigator.clipboard.writeText('').catch(() => {});
                    });
                } else {
                    navigator.clipboard.writeText('').catch(() => {});
                }
            }, 30000);
        }

        function openVaultForm(entry) {
            const form = document.getElementById('vaultEditForm');
            if (!form) return;
            form.style.display = 'block';
            const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
            setV('inputVaultEditId', entry ? entry.id : '');
            setV('inputVaultSite', entry ? (entry.origin || entry.host) : '');
            setV('inputVaultTitle', entry ? entry.title : '');
            setV('inputVaultUser', entry ? entry.username : '');
            setV('inputVaultPass', entry ? entry.password : '');
            setV('inputVaultNote', entry ? entry.note : '');
            const passEl = document.getElementById('inputVaultPass');
            if (passEl) passEl.type = 'password';
            const togBtn = document.getElementById('btnVaultTogglePass');
            if (togBtn) togBtn.textContent = isZh() ? '显示' : 'Show';
        }
        const btnVaultTogglePassEl = document.getElementById('btnVaultTogglePass');
        if (btnVaultTogglePassEl) {
            btnVaultTogglePassEl.onclick = () => {
                const passEl = document.getElementById('inputVaultPass');
                if (!passEl) return;
                const showing = passEl.type === 'text';
                const editIdEl = document.getElementById('inputVaultEditId');
                const isExisting = !!(editIdEl && editIdEl.value.trim());
                if (!showing && isExisting && config.biometric_lock && typeof window.__fynexo_request_biometric__ === 'function') {
                    window.__fynexo_request_biometric__(
                        isZh() ? '验证以查看明文密码' : 'Verify to reveal password',
                        () => {
                            passEl.type = 'text';
                            btnVaultTogglePassEl.textContent = isZh() ? '隐藏' : 'Hide';
                        }
                    );
                    return;
                }
                passEl.type = showing ? 'password' : 'text';
                btnVaultTogglePassEl.textContent = showing ? (isZh() ? '显示' : 'Show') : (isZh() ? '隐藏' : 'Hide');
            };
        }

        window.__fynexo_on_vault_list__ = function (entries, neverHosts) {
            vaultLoadedOnce = true;
            vaultEntries = Array.isArray(entries) ? entries : [];
            vaultNeverHosts = Array.isArray(neverHosts) ? neverHosts : [];
            vaultCount = vaultEntries.length;
            renderVaultSection();
        };

        let vaultGenTarget = 'box';
        window.__fynexo_on_vault_generated__ = function (pw) {
            if (vaultGenTarget === 'form') {
                const passEl = document.getElementById('inputVaultPass');
                if (passEl) {
                    passEl.value = String(pw || '');
                    passEl.type = 'text';
                }
            } else {
                const box = document.getElementById('vaultGenBox');
                const inp = document.getElementById('inputVaultGenerated');
                if (box) box.style.display = 'block';
                if (inp) inp.value = String(pw || '');
            }
        };

        const btnVaultAddEl = document.getElementById('btnVaultAddOpen');
        if (btnVaultAddEl) btnVaultAddEl.onclick = () => openVaultForm(null);
        const btnVaultCancelEl = document.getElementById('btnVaultCancel');
        if (btnVaultCancelEl) {
            btnVaultCancelEl.onclick = () => {
                const form = document.getElementById('vaultEditForm');
                if (form) form.style.display = 'none';
            };
        }
        const btnVaultSaveEl = document.getElementById('btnVaultSave');
        if (btnVaultSaveEl) {
            btnVaultSaveEl.onclick = () => {
                const valOf = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
                const origin = valOf('inputVaultSite').trim();
                const password = valOf('inputVaultPass');
                if (!origin || !password) {
                    showToast(isZh() ? '请填写网站地址与密码' : 'Website and password are required');
                    return;
                }
                sendIpc({
                    type: 'VAULT_UPSERT',
                    id: valOf('inputVaultEditId').trim(),
                    origin,
                    title: valOf('inputVaultTitle').trim(),
                    username: valOf('inputVaultUser').trim(),
                    password,
                    note: valOf('inputVaultNote').trim(),
                });
                const form = document.getElementById('vaultEditForm');
                if (form) form.style.display = 'none';
            };
        }
        const inpVaultSearchEl = document.getElementById('inputVaultSearch');
        if (inpVaultSearchEl) inpVaultSearchEl.oninput = () => renderVaultSection();
        const btnVaultGenOpenEl = document.getElementById('btnVaultGenOpen');
        if (btnVaultGenOpenEl) {
            btnVaultGenOpenEl.onclick = () => {
                vaultGenTarget = 'box';
                sendIpc({ type: 'VAULT_GENERATE_PASSWORD', length: 18, symbols: true });
            };
        }
        const btnVaultGenRefreshEl = document.getElementById('btnVaultGenRefresh');
        if (btnVaultGenRefreshEl) {
            btnVaultGenRefreshEl.onclick = () => {
                vaultGenTarget = 'box';
                sendIpc({ type: 'VAULT_GENERATE_PASSWORD', length: 18, symbols: true });
            };
        }
        const btnVaultFillGenEl = document.getElementById('btnVaultFillGen');
        if (btnVaultFillGenEl) {
            btnVaultFillGenEl.onclick = () => {
                vaultGenTarget = 'form';
                sendIpc({ type: 'VAULT_GENERATE_PASSWORD', length: 18, symbols: true });
            };
        }
        const btnVaultGenCopyEl = document.getElementById('btnVaultGenCopy');
        if (btnVaultGenCopyEl) {
            btnVaultGenCopyEl.onclick = () => {
                const inp = document.getElementById('inputVaultGenerated');
                if (inp && inp.value && navigator.clipboard) {
                    navigator.clipboard.writeText(inp.value).then(() => {
                        scheduleVaultClipboardClear(inp.value);
                        showToast(isZh() ? '已复制强密码（30 秒后自动清空剪贴板）' : 'Strong password copied (clears in 30s)');
                    }).catch(() => {});
                }
            };
        }
        const btnImpCsvEl = document.getElementById('btnImportVaultCsv');
        const fileImpCsvEl = document.getElementById('fileImportVaultCsv');
        if (btnImpCsvEl && fileImpCsvEl) {
            btnImpCsvEl.onclick = () => fileImpCsvEl.click();
            fileImpCsvEl.onchange = () => {
                const f = fileImpCsvEl.files && fileImpCsvEl.files[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => {
                    sendIpc({ type: 'VAULT_IMPORT_CSV', csv: String(reader.result || '') });
                    fileImpCsvEl.value = '';
                };
                reader.readAsText(f);
            };
        }
        const btnExpCsvEl = document.getElementById('btnExportVaultCsv');
        if (btnExpCsvEl) {
            let expArmed = false;
            let expArmTimer = null;
            btnExpCsvEl.onclick = () => {
                const zh = isZh();
                if (!expArmed) {
                    expArmed = true;
                    btnExpCsvEl.textContent = zh ? '确认导出明文 CSV?' : 'Confirm plaintext CSV?';
                    showToast(zh ? '再次点击将导出未加密明文 CSV，请注意妥善保管' : 'Click again to export UNENCRYPTED CSV — store it safely');
                    expArmTimer = setTimeout(() => {
                        expArmed = false;
                        btnExpCsvEl.textContent = zh ? '导出 CSV' : 'Export CSV';
                    }, 4000);
                    return;
                }
                expArmed = false;
                if (expArmTimer) clearTimeout(expArmTimer);
                btnExpCsvEl.textContent = zh ? '导出 CSV' : 'Export CSV';
                const doExport = () => sendIpc({ type: 'VAULT_EXPORT_CSV' });
                if (config.biometric_lock && typeof window.__fynexo_request_biometric__ === 'function') {
                    window.__fynexo_request_biometric__(
                        zh ? '验证以导出明文密码 CSV' : 'Verify to export plaintext CSV',
                        doExport
                    );
                } else {
                    doExport();
                }
            };
        }

        // One-Click Browser Data Migration UI
        function renderDetectedBrowsersList() {
            const zh = isZh();
            setPlainRowI18n(
                document.getElementById('lblBrowserImport'),
                '从 Chrome / Edge / Brave / Firefox 一键迁移数据',
                'Import from Chrome / Edge / Brave / Firefox'
            );
            setPlainRowI18n(
                document.getElementById('hintBrowserImport'),
                '自动扫描本机已安装的浏览器配置，一键合并导入书签（含文件夹）、历史记录与搜索引擎；密码请通过密码库「导入 CSV」迁入。',
                'One-click migration of bookmarks (with folders), history, and search engines from browsers installed on this PC.'
            );
            const setTxt = (id, z, e) => { const el = document.getElementById(id); if (el) el.textContent = zh ? z : e; };
            setTxt('btnRescanBrowsers', '重新扫描', 'Scan browsers');
            setTxt('lblImpBm', '书签与文件夹', 'Bookmarks');
            setTxt('lblImpHist', '浏览历史', 'Browsing history');
            setTxt('lblImpEng', '搜索引擎', 'Search engines');

            const box = document.getElementById('detectedBrowsersList');
            const allBtn = document.getElementById('btnImportAllBrowsers');
            if (allBtn) allBtn.style.display = detectedBrowsers.length >= 2 ? 'inline-flex' : 'none';
            if (!box) return;
            box.textContent = '';
            if (!detectedBrowsers.length) {
                const empty = document.createElement('div');
                empty.className = 'rc-row-empty';
                empty.textContent = browsersAutoScanned
                    ? (zh ? '未在本机检测到 Chrome / Edge / Brave / Firefox 配置文件。' : 'No Chrome / Edge / Brave / Firefox profiles detected on this PC.')
                    : (zh ? '点击右上角「重新扫描」检测本机浏览器配置文件。' : 'Click "Scan browsers" to detect local browser profiles.');
                box.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            detectedBrowsers.forEach((prof) => {
                const row = document.createElement('div');
                row.className = 'rc-row';
                row.style.gap = '10px';
                const info = document.createElement('div');
                info.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;';
                const title = document.createElement('div');
                title.style.cssText = 'font-size:12.5px;font-weight:500;color:var(--fnx-fg);';
                title.textContent = prof.display_name || prof.browser;
                const meta = document.createElement('div');
                meta.className = 'mono';
                meta.style.cssText = 'font-size:11px;color:var(--fnx-muted);';
                const parts = [];
                if (prof.has_bookmarks) {
                    parts.push(prof.bookmark_count_hint > 0
                        ? (zh ? `${prof.bookmark_count_hint} 条书签` : `${prof.bookmark_count_hint} bookmarks`)
                        : (zh ? '书签' : 'Bookmarks'));
                }
                if (prof.has_history) parts.push(zh ? '历史记录' : 'History');
                if (prof.has_search_engines) parts.push(zh ? '搜索引擎' : 'Search engines');
                meta.textContent = parts.join(' · ');
                info.append(title, meta);

                const impBtn = document.createElement('button');
                impBtn.type = 'button';
                impBtn.className = 'action-btn primary compact';
                impBtn.textContent = zh ? '一键导入' : 'Import';
                impBtn.onclick = () => {
                    const chk = (id) => { const el = document.getElementById(id); return el ? !!el.checked : true; };
                    sendIpc({
                        type: 'IMPORT_BROWSER_PROFILE',
                        profile_id: prof.id,
                        bookmarks: chk('chkImpBm'),
                        history: chk('chkImpHist'),
                        search_engines: chk('chkImpEng'),
                    });
                };
                row.append(info, impBtn);
                frag.appendChild(row);
            });
            box.appendChild(frag);
        }

        window.__fynexo_on_detected_browsers__ = function (list) {
            browsersAutoScanned = true;
            detectedBrowsers = Array.isArray(list) ? list : [];
            renderDetectedBrowsersList();
        };
        window.__fynexo_on_browser_import_done__ = function () {
            renderDetectedBrowsersList();
        };
        const btnRescanEl = document.getElementById('btnRescanBrowsers');
        if (btnRescanEl) {
            btnRescanEl.onclick = () => {
                browsersAutoScanned = true;
                sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
            };
        }
        const btnImportAllEl = document.getElementById('btnImportAllBrowsers');
        if (btnImportAllEl) {
            btnImportAllEl.onclick = () => {
                const chk = (id) => { const el = document.getElementById(id); return el ? !!el.checked : true; };
                sendIpc({
                    type: 'IMPORT_BROWSER_PROFILE',
                    profile_id: '__all__',
                    bookmarks: chk('chkImpBm'),
                    history: chk('chkImpHist'),
                    search_engines: chk('chkImpEng'),
                });
            };
        }
        const btnOpenFullHistEl = document.getElementById('btnOpenFullHistory');
        if (btnOpenFullHistEl) {
            btnOpenFullHistEl.onclick = () => {
                sendIpc({ type: 'NEW_TAB', url: 'fynexo://history' });
            };
        }

        // =========================================================================
        // Customizable & Drag-Reorderable Desktop Toolbar Studio
        // =========================================================================
        const DEFAULT_TOOLBAR_ITEMS = ['vault', 'downloads', 'extensions', 'shield', 'sidepanel', 'split'];
        const TOOLBAR_ITEM_CATALOG = [
            { id: 'vault', zh: '密码自动填充钥匙', en: 'Password Vault autofill key', descZh: '命中已保存登录信息的网站时自动亮起', descEn: 'Appears automatically on sites with saved logins' },
            { id: 'downloads', zh: '下载管理', en: 'Downloads manager', descZh: '正在下载或有近期下载时显示', descEn: 'Shows active or recent downloads' },
            { id: 'extensions', zh: 'Chrome 扩展中心', en: 'Chrome Extensions hub', descZh: '已钉选扩展与扩展菜单', descEn: 'Pinned Chrome extensions & hub' },
            { id: 'shield', zh: '隐私与广告拦截盾', en: 'Adblock & Privacy Shield', descZh: '拦截计数与站点盾牌开关', descEn: 'Block counter & per-site shield' },
            { id: 'sidepanel', zh: '分屏侧边栏 (Alt+S)', en: 'Side Panel (Alt+S)', descZh: '开启侧边栏扩展后显示', descEn: 'Shown when Side Panel extension is on' },
            { id: 'split', zh: '双栏分屏视图', en: 'Split View toggle', descZh: '左右双网页并排分屏', descEn: 'Side-by-side dual webpage view' },
            { id: 'translate', zh: '一键双语翻译 (快捷钉选)', en: 'Bilingual Translate (Pin)', descZh: '在顶栏一键触发整页双语翻译', descEn: 'One-click in-place page translation' },
            { id: 'screenshot', zh: '整页滚动长截图 (快捷钉选)', en: 'Full-Page Screenshot (Pin)', descZh: '一键截取完整网页长 PNG', descEn: 'Capture full scrollable page PNG' },
            { id: 'qr', zh: '离线网页二维码 (快捷钉选)', en: 'Offline QR Code (Pin)', descZh: '一键弹出当前页二维码供手机扫码', descEn: 'Instant offline QR code for mobile handoff' },
            { id: 'force_dark', zh: '智能夜间开关 (快捷钉选)', en: 'Smart Force Dark (Pin)', descZh: '在顶栏快速切换护眼深色模式', descEn: 'Quick toggle for Smart Force Dark' },
            { id: 'send_tab', zh: '发送标签到其他设备 (快捷钉选)', en: 'Send Tab to Devices (Pin)', descZh: '一键推送当前页到跨端云同步', descEn: 'Push active page to synced devices' },
            { id: 'passwords', zh: '打开密码库 (快捷钉选)', en: 'Open Password Vault (Pin)', descZh: '一键直达本地加密密码管理页', descEn: 'Quick shortcut to encrypted Password Vault' },
        ];
        let draggedToolbarKey = '';

        function getActiveToolbarItems() {
            if (styles && styles.topbar && Array.isArray(styles.topbar.toolbar_items) && styles.topbar.toolbar_items.length) {
                return styles.topbar.toolbar_items.slice();
            }
            return DEFAULT_TOOLBAR_ITEMS.slice();
        }

        function setActiveToolbarItems(nextItems, toastMsg) {
            if (!styles.topbar) styles.topbar = {};
            styles.topbar.toolbar_items = nextItems.slice();
            renderToolbarOrderStudio();
            pushStyles(toastMsg || '');
        }

        function renderToolbarOrderStudio() {
            const zh = isZh();
            setPlainRowI18n(
                document.getElementById('lblToolbarStudio'),
                '自定义工具栏按钮顺序与快捷钉选',
                'Customize & reorder desktop toolbar'
            );
            setPlainRowI18n(
                document.getElementById('hintToolbarStudio'),
                '支持拖拽排序（或点击 ↑ / ↓）自由编排顶栏右侧按钮顺序，并可把双语翻译、长截图、二维码、夜间模式、发送标签、密码库直接钉到顶栏。',
                'Drag items (or click ↑/↓) to reorder right-side toolbar buttons and pin quick actions like Translate, Screenshot, QR, Force Dark, or Send Tab.'
            );
            const btnReset = document.getElementById('btnResetToolbarItems');
            if (btnReset) btnReset.textContent = zh ? '恢复默认' : 'Reset default';

            const box = document.getElementById('toolbarOrderList');
            if (!box) return;
            box.textContent = '';

            const active = getActiveToolbarItems();
            const activeSet = new Set(active);
            const orderedCatalog = [];
            active.forEach((id) => {
                const def = TOOLBAR_ITEM_CATALOG.find((c) => c.id === id);
                if (def) orderedCatalog.push(def);
            });
            TOOLBAR_ITEM_CATALOG.forEach((def) => {
                if (!activeSet.has(def.id)) orderedCatalog.push(def);
            });

            const frag = document.createDocumentFragment();
            orderedCatalog.forEach((item) => {
                const enabled = activeSet.has(item.id);
                const activeIdx = active.indexOf(item.id);
                const row = document.createElement('div');
                row.className = 'rc-row';
                row.style.cssText = 'gap:10px;align-items:center;' + (enabled ? 'cursor:grab;' : 'opacity:0.72;');
                row.draggable = enabled;

                if (enabled) {
                    row.addEventListener('dragstart', (ev) => {
                        draggedToolbarKey = item.id;
                        row.style.opacity = '0.45';
                        try { ev.dataTransfer.setData('text/plain', item.id); } catch (_) {}
                    });
                    row.addEventListener('dragend', () => {
                        draggedToolbarKey = '';
                        row.style.opacity = '';
                    });
                    row.addEventListener('dragover', (ev) => {
                        if (draggedToolbarKey && draggedToolbarKey !== item.id) {
                            ev.preventDefault();
                            row.style.borderColor = 'var(--fnx-accent)';
                        }
                    });
                    row.addEventListener('dragleave', () => {
                        row.style.borderColor = '';
                    });
                    row.addEventListener('drop', (ev) => {
                        ev.preventDefault();
                        row.style.borderColor = '';
                        const fromId = draggedToolbarKey;
                        if (!fromId || fromId === item.id) return;
                        const next = getActiveToolbarItems();
                        const fromIdx = next.indexOf(fromId);
                        const toIdx = next.indexOf(item.id);
                        if (fromIdx < 0 || toIdx < 0) return;
                        const [moved] = next.splice(fromIdx, 1);
                        next.splice(toIdx, 0, moved);
                        setActiveToolbarItems(next, zh ? '已更新顶栏按钮顺序' : 'Updated toolbar button order');
                    });
                }

                const grip = document.createElement('span');
                grip.className = 'mono';
                grip.style.cssText = 'font-size:12px;color:var(--fnx-faint);user-select:none;width:16px;text-align:center;';
                grip.textContent = enabled ? '::' : '·';

                const info = document.createElement('div');
                info.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;';
                const titleEl = document.createElement('div');
                titleEl.style.cssText = 'font-size:12.5px;font-weight:500;color:var(--fnx-fg);';
                titleEl.textContent = zh ? item.zh : item.en;
                const descEl = document.createElement('div');
                descEl.style.cssText = 'font-size:11px;color:var(--fnx-muted);';
                descEl.textContent = zh ? item.descZh : item.descEn;
                info.appendChild(titleEl);
                info.appendChild(descEl);

                const ctrls = document.createElement('div');
                ctrls.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

                if (enabled) {
                    const upBtn = document.createElement('button');
                    upBtn.type = 'button';
                    upBtn.className = 'action-btn compact';
                    upBtn.textContent = '↑';
                    upBtn.disabled = activeIdx <= 0;
                    upBtn.onclick = () => {
                        const next = getActiveToolbarItems();
                        if (activeIdx > 0) {
                            [next[activeIdx - 1], next[activeIdx]] = [next[activeIdx], next[activeIdx - 1]];
                            setActiveToolbarItems(next);
                        }
                    };
                    const dnBtn = document.createElement('button');
                    dnBtn.type = 'button';
                    dnBtn.className = 'action-btn compact';
                    dnBtn.textContent = '↓';
                    dnBtn.disabled = activeIdx < 0 || activeIdx >= active.length - 1;
                    dnBtn.onclick = () => {
                        const next = getActiveToolbarItems();
                        if (activeIdx >= 0 && activeIdx < next.length - 1) {
                            [next[activeIdx], next[activeIdx + 1]] = [next[activeIdx + 1], next[activeIdx]];
                            setActiveToolbarItems(next);
                        }
                    };
                    ctrls.appendChild(upBtn);
                    ctrls.appendChild(dnBtn);
                }

                const sw = document.createElement('button');
                sw.type = 'button';
                sw.className = 'fnx-switch' + (enabled ? ' on' : '');
                sw.setAttribute('role', 'switch');
                sw.setAttribute('aria-checked', enabled ? 'true' : 'false');
                sw.onclick = () => {
                    const next = getActiveToolbarItems();
                    if (enabled) {
                        const filtered = next.filter((k) => k !== item.id);
                        setActiveToolbarItems(filtered.length ? filtered : ['shield'], zh ? '已更新顶栏按钮' : 'Toolbar updated');
                    } else {
                        next.push(item.id);
                        setActiveToolbarItems(next, zh ? '已钉选到顶栏' : 'Pinned to toolbar');
                    }
                };
                ctrls.appendChild(sw);
                row.appendChild(grip);
                row.appendChild(info);
                row.appendChild(ctrls);
                frag.appendChild(row);
            });
            box.appendChild(frag);
        }

        const btnResetTbEl = document.getElementById('btnResetToolbarItems');
        if (btnResetTbEl) {
            btnResetTbEl.onclick = () => {
                setActiveToolbarItems(
                    DEFAULT_TOOLBAR_ITEMS.slice(),
                    isZh() ? '已恢复默认顶栏按钮布局' : 'Restored default toolbar buttons'
                );
            };
        }

        var jsonEditorDirty = false;
        var dirtySections = new Set();
        var ALL_LAZY_SECTION_IDS = [
            'sec-appearance',
            'sec-general',
            'sec-modes',
            'sec-search',
            'sec-bookmarks',
            'sec-rules',
            'sec-passwords',
            'sec-privacy',
            'sec-extensions',
            'sec-styles',
            'sec-shortcuts',
        ];

        function renderSectionById(secId) {
            if (dirtySections) dirtySections.delete(secId);
            switch (secId) {
                case 'sec-appearance':
                    renderThemeGrid();
                    renderColorTokensStudio();
                    break;
                case 'sec-general':
                    renderProfilesTable();
                    renderWorkspacesTable();
                    break;
                case 'sec-modes':
                    renderModeProfilesSection();
                    break;
                case 'sec-search':
                    renderEngineTable();
                    renderBangsTable();
                    break;
                case 'sec-bookmarks':
                    renderShortcutsTable();
                    break;
                case 'sec-rules':
                    renderAdblockDomainLists();
                    break;
                case 'sec-passwords':
                    renderVaultSection();
                    break;
                case 'sec-privacy':
                    renderSitePermissionsTable();
                    renderHistoryTable();
                    renderDetectedBrowsersList();
                    break;
                case 'sec-extensions':
                    renderBuiltinExtensions();
                    renderChromeExtensionsPane();
                    renderSiteRulesList();
                    renderCloudExtensions();
                    break;
                case 'sec-styles':
                    renderToolbarOrderStudio();
                    if (jsonEditorDirty && jsonEditorEl && document.activeElement !== jsonEditorEl) {
                        jsonEditorEl.value = JSON.stringify(styles, null, 2);
                        jsonEditorDirty = false;
                    }
                    break;
                case 'sec-shortcuts':
                    renderKeybindsGrid();
                    break;
                default:
                    break;
            }
        }

        function flushDirtySettingsSection(secId) {
            if (!secId || !dirtySections) return;
            if (dirtySections.has(secId) || (secId === 'sec-styles' && jsonEditorDirty)) {
                renderSectionById(secId);
            }
        }

        function renderAllSections(onlyActive) {
            if (onlyActive) {
                ALL_LAZY_SECTION_IDS.forEach((id) => dirtySections.add(id));
                const activeEls = document.querySelectorAll('.sec-block.active');
                activeEls.forEach((el) => {
                    if (el && el.id) renderSectionById(el.id);
                });
            } else {
                dirtySections.clear();
                ALL_LAZY_SECTION_IDS.forEach((id) => renderSectionById(id));
            }
            applySettingsSurface();
            syncFormControls();
        }

        window.__fynexo_on_settings_runtime__ = function(payload) {
            if (!payload) return;
            if (payload.config) config = Object.assign(config, payload.config);
            if (payload.styles) {
                styles = payload.styles;
                const stylesSec = document.getElementById('sec-styles');
                if (document.activeElement !== jsonEditorEl) {
                    if (stylesSec && stylesSec.classList.contains('active')) {
                        jsonEditorEl.value = JSON.stringify(styles, null, 2);
                        jsonEditorDirty = false;
                    } else {
                        jsonEditorDirty = true;
                    }
                }
            }
            if (payload.active_theme) activeTheme = payload.active_theme;
            if (Array.isArray(payload.themes)) themes = payload.themes;
            if (Array.isArray(payload.bookmarks)) bookmarks = payload.bookmarks;
            if (Array.isArray(payload.shared_tabs)) sharedTabs = payload.shared_tabs;
            if (typeof payload.vault_count === 'number') vaultCount = payload.vault_count;
            if (Array.isArray(payload.workspaces)) workspaces = payload.workspaces;
            if (Array.isArray(payload.site_rules)) siteRules = payload.site_rules;
            if (payload.adblock) adblockCfg = payload.adblock;
            if (typeof payload.shield_pin_set === 'boolean') shieldPinSet = payload.shield_pin_set;
            if (typeof payload.shield_pin_unlocked === 'boolean') shieldPinUnlocked = payload.shield_pin_unlocked;
            if (payload.keybinds) keybinds = Object.assign({}, DEFAULT_KEYBINDS, payload.keybinds);
            if (payload.themes_dir) themesDir = payload.themes_dir;
            if (payload.styles_path) stylesPath = payload.styles_path;
            if (payload.data_dir) dataDir = payload.data_dir;
            if (typeof payload.blocked_ads === 'number') rustBlockedAds = payload.blocked_ads;
            blockedAds = resolveTotalBlockedAds(rustBlockedAds);
            if (Array.isArray(payload.chrome_extensions)) chromeExtensions = payload.chrome_extensions;
            if (typeof payload.chrome_ext_engine_active === 'boolean') chromeExtEngineActive = payload.chrome_ext_engine_active;
            if (payload.site_permissions && typeof payload.site_permissions === 'object') sitePermissions = payload.site_permissions;
            if (Array.isArray(payload.profiles)) browserProfiles = payload.profiles;
            if (typeof payload.active_profile_id === 'string' && payload.active_profile_id) activeProfileId = payload.active_profile_id;
            if (typeof payload.app_version === 'string' && payload.app_version) appVersion = payload.app_version;
            if (Array.isArray(payload.history)) {
                historyEntries = payload.history;
                historyCount = historyEntries.length;
            }
            renderAllSections(true);
        };

        renderAllSections(false);
