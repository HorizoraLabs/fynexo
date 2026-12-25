(function () {
   // Lightweight Content-Tab Agent (Windows Dual-WebView: zero chrome DOM/CSS bloat)
   if (window.top !== window.self) return;
   if (window.location && window.location.href === 'about:blank') return;

   const __FNX_IPC_TOKEN = '__FNX_IPC_TOKEN__';
   const __FNX_BRIDGE_TOKEN = '__FNX_BRIDGE_TOKEN__';
   const __FNX_ROLE = '__FNX_ROLE__';
   const IS_HUD_SHELL = __FNX_ROLE === 'hud';
   const IS_CONTENT_TAB = __FNX_ROLE === 'content';
   const __FNX_MOBILE_HOST = __FNX_MOBILE_HOST__;
   const __fnxIsInternalOriginInit = (() => {
      try {
         const h = String((window.location && window.location.href) || '').trim().toLowerCase();
         return (
            h.startsWith('fynexo://') ||
            /^https?:\/\/fynexo\.localhost(?::\d+)?(?:[/?#]|$)/.test(h)
         );
      } catch (_) {
         return false;
      }
   })();

   const __fnxJsonStringify = JSON.stringify;
   const __fnxJsonParse = JSON.parse;
   const __fnxDefineProperty = Object.defineProperty;
   const __fnxFreeze = Object.freeze;
   const __fnxReflectApply =
      typeof Reflect === 'object' && Reflect && typeof Reflect.apply === 'function'
         ? Reflect.apply
         : null;
   const __fnxFuncApply = Function.prototype.apply;
   const __fnxArraySlice = Array.prototype.slice;
   let __fnxIpcPost =
      window.ipc && typeof window.ipc.postMessage === 'function'
         ? window.ipc.postMessage.bind(window.ipc)
         : null;

   function shieldExternalWindowIpc() {
      if (__fnxIsInternalOriginInit || !__fnxIpcPost) return;
      try {
         const noopStub = __fnxFreeze({ postMessage: function () {} });
         __fnxDefineProperty(window, 'ipc', {
            value: noopStub,
            writable: false,
            configurable: false,
            enumerable: false,
         });
      } catch (_) {}
   }
   shieldExternalWindowIpc();

   function exposeReadOnly(name, fn) {
      try {
         __fnxDefineProperty(window, name, {
            value: fn,
            writable: false,
            configurable: false,
            enumerable: false,
         });
      } catch (_) {
         window[name] = fn;
      }
   }

   function exposeBridge(name, fn) {
      function guarded() {
         'use strict';
         const len = arguments.length;
         if (len < 1 || arguments[len - 1] !== __FNX_BRIDGE_TOKEN) return;
         const forwarded = __fnxArraySlice.call(arguments, 0, len - 1);
         if (__fnxReflectApply) {
            return __fnxReflectApply(fn, null, forwarded);
         }
         return __fnxFuncApply.call(fn, null, forwarded);
      }
      exposeReadOnly(name, guarded);
   }

   __FNX_I18N__;

   __FNX_DEFAULTS__;

   const bootPayload = __FNX_INITIAL_JSON__ || {};
   const DEFAULT_CONTENT_CONFIG = {
      language: 'zh',
      theme: 'obsidian',
      adblock: true,
      popup_blocker: true,
      adblock_strict_third_party: true,
      content_filter_mode: 'moderate',
      force_dark: false,
      enforce_perf: false,
      reduce_animations: false,
      incognito: false,
      allow_page_eval: false,
      ext_reader_mode: false,
      ext_yt_ad_skipper: false,
      ext_gh_harmonizer: false,
      ext_media_booster: false,
      ext_userscript_engine: true,
      ext_mouse_gestures: true,
      clean_urls: true,
      selection_popup: true,
      active_mode: 'auto',
      mode_profiles: [],
      site_overrides: {},
      homepage: 'fynexo://newtab',
   };
   let rawBaseConfig = Object.assign({}, DEFAULT_CONTENT_CONFIG, bootPayload.config || {});
   let config = Object.assign({}, rawBaseConfig);

   // Early document_start YouTube Ad Shield for Windows Dual-WebView content tabs
   (() => {
      let host = '';
      try {
         host = String((window.location && window.location.hostname) || '').toLowerCase();
      } catch (_) {}
      if (host !== 'youtube.com' && !host.endsWith('.youtube.com')) return;
      const AD_KEYS = new Set(['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams']);
      const AD_RENDERERS = new Set([
         'adSlotRenderer',
         'promotedSparklesWebRenderer',
         'promotedSparklesTextSearchRenderer',
         'promotedVideoRenderer',
         'inFeedAdLayoutRenderer',
         'statementBannerRenderer',
         'mealbarPromoRenderer',
         'videoDisplayFullButtonedRenderer',
      ]);
      const shouldStrip = () => config.adblock !== false || !!config.ext_yt_ad_skipper;
      function pruneYtObj(node, depth) {
         if (!node || typeof node !== 'object' || depth > 14) return false;
         let mutated = false;
         if (Array.isArray(node)) {
            let w = 0;
            for (let i = 0; i < node.length; i++) {
               const it = node[i];
               if (it && typeof it === 'object') {
                  let drop = false;
                  for (const rk of AD_RENDERERS) {
                     if (Object.prototype.hasOwnProperty.call(it, rk)) { drop = true; break; }
                  }
                  if (drop) {
                     mutated = true;
                     continue;
                  }
                  if (pruneYtObj(it, depth + 1)) mutated = true;
               }
               node[w++] = it;
            }
            if (w !== node.length) {
               node.length = w;
               mutated = true;
            }
            return mutated;
         }
         for (const ak of AD_KEYS) {
            if (Object.prototype.hasOwnProperty.call(node, ak)) {
               const curVal = node[ak];
               if (Array.isArray(curVal)) {
                  if (curVal.length > 0) {
                     node[ak] = [];
                     mutated = true;
                  }
               } else if (curVal !== undefined) {
                  node[ak] = undefined;
                  mutated = true;
               }
            }
         }
         for (const rk of AD_RENDERERS) {
            if (Object.prototype.hasOwnProperty.call(node, rk)) {
               delete node[rk];
               mutated = true;
            }
         }
         const keys = Object.keys(node);
         for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (k === 'streamingData' || k === 'videoDetails' || k === 'captions' || k === 'storyboards') continue;
            const v = node[k];
            if (v && typeof v === 'object' && pruneYtObj(v, depth + 1)) mutated = true;
         }
         return mutated;
      }
      ['ytInitialPlayerResponse', 'ytInitialData'].forEach((prop) => {
         try {
            let backing = window[prop];
            if (backing && typeof backing === 'object' && shouldStrip()) pruneYtObj(backing, 0);
            Object.defineProperty(window, prop, {
               configurable: true,
               enumerable: true,
               get() { return backing; },
               set(val) {
                  if (val && typeof val === 'object' && shouldStrip()) {
                     try { pruneYtObj(val, 0); } catch (_) {}
                  }
                  backing = val;
               },
            });
         } catch (_) {}
      });
      try {
         const origJsonParse = JSON.parse;
         JSON.parse = function (text, reviver) {
            const parsed = origJsonParse.call(this, text, reviver);
            if (
               parsed &&
               typeof parsed === 'object' &&
               typeof text === 'string' &&
               text.length > 64 &&
               shouldStrip() &&
               (text.includes('adPlacements') ||
                  text.includes('playerAds') ||
                  text.includes('adSlots') ||
                  text.includes('adBreakHeartbeatParams'))
            ) {
               try { pruneYtObj(parsed, 0); } catch (_) {}
            }
            return parsed;
         };
      } catch (_) {}
      if (typeof window.fetch === 'function') {
         const origFetch = window.fetch.bind(window);
         window.fetch = function (input, init) {
            const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
            const isYtApi = shouldStrip() && /\/youtubei\/v1\/(?:player|next|browse|search)(?:[?#]|$)/i.test(urlStr);
            const p = origFetch(input, init);
            if (!isYtApi) return p;
            return p.then((res) => {
               try {
                  if (!res || !res.ok) return res;
                  const ct = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
                  if (!ct.toLowerCase().includes('json')) return res;
                  return res.clone().text().then((txt) => {
                     try {
                        const data = __fnxJsonParse(txt);
                        const changed = pruneYtObj(data, 0);
                        if (!changed) return res;
                        const headers = new Headers(res.headers);
                        headers.delete('content-length');
                        return new Response(__fnxJsonStringify(data), { status: res.status, statusText: res.statusText, headers });
                     } catch (_) { return res; }
                  }).catch(() => res);
               } catch (_) { return res; }
            });
         };
      }
   })();
   let styles = bootPayload.styles || {};
   let readerPrefs = Object.assign(
      { theme: 'auto', font_family: 'sans', font_size: 18, line_height: 1.75, max_width: 720 },
      bootPayload.reader || (styles && styles.reader) || {},
   );
   let scrollbarStyle = String(
      bootPayload.scrollbar_style || (styles && styles.tokens && styles.tokens.scrollbar_style) || 'default',
   ).toLowerCase();
   let animationSpeed = Number.isFinite(Number(bootPayload.animation_speed))
      ? Number(bootPayload.animation_speed)
      : styles && styles.tokens && Number.isFinite(Number(styles.tokens.animation_speed))
        ? Number(styles.tokens.animation_speed)
        : 1.0;
   let activeTheme = Object.assign({}, DEFAULT_STYLES.colors, bootPayload.active_theme || {});
   let keybinds = Object.assign({}, DEFAULT_KEYBINDS, bootPayload.keybinds || {});
   let enabledRules = Array.isArray(bootPayload.enabled_rules)
      ? bootPayload.enabled_rules
      : Array.isArray(bootPayload.site_rules)
        ? bootPayload.site_rules.filter((r) => r && r.enabled)
        : [];
   let adblockWhitelist = Array.isArray(bootPayload.adblock_whitelist)
      ? bootPayload.adblock_whitelist
      : [];
   let popupAllowedDomains = Array.isArray(bootPayload.popup_allowed)
      ? bootPayload.popup_allowed
      : [];
   let tabState = bootPayload.tabs || { active_id: 0, tabs: [] };

   // Smart Popup & Popunder Blocker for external websites (blocks click-hijack window.open,
   // about:blank popunders, invisible full-screen click overlays, and programmatic target=_blank a.click()).
   (() => {
      if (__fnxIsInternalOriginInit) return;
      let pageHost = '';
      try {
         pageHost = String((window.location && window.location.hostname) || '').toLowerCase();
      } catch (_) {}
      if (!pageHost || pageHost === 'fynexo.localhost' || isLocalDevHost(pageHost)) {
         return;
      }

      function hostInList(host, list) {
         if (!host || !Array.isArray(list) || !list.length) return false;
         const clean = host.toLowerCase().replace(/^www\./, '');
         for (let i = 0; i < list.length; i++) {
            const d = String(list[i] || '').toLowerCase().replace(/^www\./, '');
            if (d && (clean === d || clean.endsWith('.' + d))) return true;
         }
         return false;
      }

      function rootSite(host) {
         const parts = String(host || '').toLowerCase().replace(/\.$/, '').split('.');
         if (parts.length <= 2) return parts.join('.');
         const last2 = parts.slice(-2).join('.');
         if (/^(co|org|ac|gov)\.(uk|jp|kr|nz|in|za|id|th)$|^(com|net|org|gov|edu)\.(cn|tw|hk|au|br|sg|my|mx|tr|ua|vn|ar)$|^(github\.io|gitlab\.io|pages\.dev|vercel\.app|netlify\.app)$/.test(last2)) {
            return parts.slice(-3).join('.');
         }
         return last2;
      }

      function isSameSiteUrl(rawUrl) {
         try {
            const u = new URL(rawUrl, window.location.href);
            return rootSite(u.hostname) === rootSite(pageHost);
         } catch (_) {
            return false;
         }
      }

      function isAuthOrCheckout(rawUrl) {
         const low = String(rawUrl || '').toLowerCase();
         return (
            /\/\/(auth|login|signin|sso|oauth|accounts?|passport|id)\./.test(low) ||
            low.includes('accounts.google.com') ||
            low.includes('login.microsoftonline.com') ||
            low.includes('appleid.apple.com') ||
            low.includes('open.weixin.qq.com') ||
            low.includes('auth.alipay.com') ||
            low.includes('checkout.stripe.com') ||
            low.includes('paypal.com/checkout') ||
            low.includes('/oauth') ||
            low.includes('/authorize') ||
            low.includes('/sso/') ||
            low.includes('/signin') ||
            low.includes('/login')
         );
      }

      function isPopupGuardEnabled() {
         if (config.popup_blocker === false) return false;
         if (hostInList(pageHost, popupAllowedDomains) || hostInList(pageHost, adblockWhitelist)) {
            return false;
         }
         return true;
      }

      let lastTrustedLinkHref = '';
      let lastTrustedLinkTs = 0;
      let lastNotifyTs = 0;

      function isOverlayHijackAnchor(a) {
         try {
            const st = window.getComputedStyle(a);
            if (!st) return false;
            if (parseFloat(st.opacity) < 0.05 || st.visibility === 'hidden') return true;
            if (st.position === 'fixed' || st.position === 'absolute') {
               const r = a.getBoundingClientRect();
               const vw = window.innerWidth || 1280;
               const vh = window.innerHeight || 720;
               if (r.width >= vw * 0.72 && r.height >= vh * 0.65 && !String(a.textContent || '').trim()) {
                  return true;
               }
            }
         } catch (_) {}
         return false;
      }

      function notifyPopupBlocked(targetUrl) {
         const now = Date.now();
         if (now - lastNotifyTs < 450) return;
         lastNotifyTs = now;
         try {
            if (__fnxIpcPost) {
               __fnxIpcPost(
                  __fnxJsonStringify({
                     type: 'POPUP_BLOCKED',
                     source_host: pageHost,
                     target_url: String(targetUrl || '').slice(0, 1024),
                     __t: __FNX_IPC_TOKEN,
                  }),
               );
            }
         } catch (_) {}
      }

      const recordTrustedLink = (e) => {
         if (!e || !e.isTrusted) return;
         const target = e.target && e.target.closest ? e.target.closest('a[href]') : null;
         if (!target) {
            lastTrustedLinkHref = '';
            lastTrustedLinkTs = 0;
            return;
         }
         if (isPopupGuardEnabled() && isOverlayHijackAnchor(target)) {
            if (true) {
               e.preventDefault();
               e.stopImmediatePropagation();
               notifyPopupBlocked(target.href || '');
            }
            return;
         }
         lastTrustedLinkHref = String(target.href || '');
         lastTrustedLinkTs = Date.now();
      };
      document.addEventListener('pointerdown', recordTrustedLink, true);
      document.addEventListener('click', recordTrustedLink, true);

      try {
         const origOpen = window.open;
         if (typeof origOpen === 'function') {
            window.open = function (url, target, features) {
               if (!isPopupGuardEnabled()) {
                  return origOpen.apply(this, arguments);
               }
               const rawStr = url == null ? '' : String(url).trim();
               const targetStr = target == null ? '' : String(target).trim().toLowerCase();
               if (targetStr === '_self' || targetStr === '_parent' || targetStr === '_top') {
                  return origOpen.apply(this, arguments);
               }
               // Block about:blank / empty popunders (`const w = window.open(''); w.location = adUrl`)
               if (!rawStr || rawStr.toLowerCase() === 'about:blank') {
                  notifyPopupBlocked('about:blank');
                  return null;
               }
               let resolved = rawStr;
               try {
                  resolved = new URL(rawStr, window.location.href).href;
               } catch (_) {}
               if (isSameSiteUrl(resolved) || isAuthOrCheckout(resolved)) {
                  return origOpen.apply(this, arguments);
               }
               // Allow only if matching a very recent trusted visible <a> click
               const hasRecentAnchor =
                  lastTrustedLinkHref &&
                  Date.now() - lastTrustedLinkTs < 650 &&
                  lastTrustedLinkHref === resolved;
               if (hasRecentAnchor) {
                  return origOpen.apply(this, arguments);
               }
               notifyPopupBlocked(resolved);
               return null;
            };
         }
      } catch (_) {}

      try {
         const origAnchorClick = HTMLAnchorElement.prototype.click;
         if (typeof origAnchorClick === 'function') {
            HTMLAnchorElement.prototype.click = function () {
               if (isPopupGuardEnabled()) {
                  const tgt = String(this.target || '').trim().toLowerCase();
                  const href = String(this.href || '').trim();
                  const isNewWin = tgt === '_blank' || tgt === '_new' || (tgt && tgt !== '_self' && tgt !== '_parent' && tgt !== '_top');
                  if (isNewWin && href && /^https?:\/\//i.test(href) && !this.hasAttribute('download')) {
                     if (!isSameSiteUrl(href) && !isAuthOrCheckout(href)) {
                        const hasRecentAnchor =
                           lastTrustedLinkHref &&
                           Date.now() - lastTrustedLinkTs < 650 &&
                           lastTrustedLinkHref === href;
                        if (!hasRecentAnchor) {
                           notifyPopupBlocked(href);
                           return;
                        }
                     }
                  }
               }
               return origAnchorClick.apply(this, arguments);
            };
         }
      } catch (_) {}
   })();
   let isFullscreen = false;
   let isTabMutedState = false;
   let isBackgroundParked = false;
   let bootSyncDone = false;
   let onBootSyncDoneCb = null;

   const MODE_BOOL_KEYS = [
      'adblock',
      'force_dark',
      'ext_side_panel',
      'ext_reader_mode',
      'ext_yt_ad_skipper',
      'ext_gh_harmonizer',
      'ext_media_booster',
      'ext_userscript_engine',
      'ext_mouse_gestures',
   ];

   function isLocalDevHost(host) {
      const h = String(host || '').toLowerCase();
      if (!h || h === 'fynexo.localhost') return false;
      if (
         h === 'localhost' ||
         h === '0.0.0.0' ||
         h === '::1' ||
         h === '[::1]' ||
         h.endsWith('.localhost') ||
         h.endsWith('.local') ||
         h.endsWith('.test')
      ) {
         return true;
      }
      return (
         /^127\.\d+\.\d+\.\d+$/.test(h) ||
         /^10\.\d+\.\d+\.\d+$/.test(h) ||
         /^192\.168\.\d+\.\d+$/.test(h) ||
         /^172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(h)
      );
   }

   function resolveSiteOverrideKey() {
      try {
         if (isInternalAny()) return '';
         const h = String((window.location && window.location.hostname) || '').toLowerCase();
         if (!h) return '';
         const port = String((window.location && window.location.port) || '');
         if (port && (isLocalDevHost(h) || (port !== '80' && port !== '443'))) {
            return `${h}:${port}`;
         }
         return h;
      } catch (_) {
         return '';
      }
   }

   function getCurrentSiteOverride() {
      const key = resolveSiteOverrideKey();
      const map = rawBaseConfig && rawBaseConfig.site_overrides;
      if (!key || !map || typeof map !== 'object') return null;
      const ov = map[key];
      return ov && typeof ov === 'object' ? ov : null;
   }

   function matchModeDomainPattern(hostname, hostPort, pattern) {
      const p = String(pattern || '*').trim().toLowerCase();
      if (!p || p === '*') return true;
      if (p.includes(':')) {
         const cur = String(hostPort || hostname || '').toLowerCase();
         const normP = p.replace(/^www\./, '');
         return cur === normP || cur.replace(/^www\./, '') === normP;
      }
      const clean = p.startsWith('*.') ? p.slice(2) : p.replace(/^www\./, '');
      const h = String(hostname || '').toLowerCase();
      return h === clean || h.endsWith('.' + clean);
   }

   function resolveActiveModeProfile() {
      if (isInternalAny()) return null;
      const modePref = String(rawBaseConfig.active_mode || 'auto').trim().toLowerCase();
      const profiles = Array.isArray(rawBaseConfig.mode_profiles) ? rawBaseConfig.mode_profiles : [];
      if (modePref === 'default' || modePref === 'off') return null;
      if (modePref === 'auto') {
         const curHost = String((window.location && window.location.hostname) || '').toLowerCase();
         const curPort = String((window.location && window.location.port) || '');
         const curHostPort = curPort ? `${curHost}:${curPort}` : curHost;
         if (!curHost) return null;
         for (let i = 0; i < profiles.length; i++) {
            const p = profiles[i];
            if (!p || !Array.isArray(p.auto_domains)) continue;
            for (let j = 0; j < p.auto_domains.length; j++) {
               const pat = String(p.auto_domains[j] || '').trim().toLowerCase();
               if (!pat) continue;
               if (
                  matchModeDomainPattern(curHost, curHostPort, pat) ||
                  (pat === 'localhost' && isLocalDevHost(curHost))
               ) {
                  return p;
               }
            }
         }
         return null;
      }
      for (let i = 0; i < profiles.length; i++) {
         const p = profiles[i];
         if (p && String(p.id || '').toLowerCase() === modePref) return p;
      }
      return null;
   }

   function recomputeEffectiveConfig() {
      const next = Object.assign({}, rawBaseConfig);
      const prof = resolveActiveModeProfile();
      if (prof) {
         const isAutoMode = String(rawBaseConfig.active_mode || 'auto').trim().toLowerCase() === 'auto';
         for (let i = 0; i < MODE_BOOL_KEYS.length; i++) {
            const k = MODE_BOOL_KEYS[i];
            if (typeof prof[k] !== 'boolean') continue;
            if (k === 'force_dark' || k === 'adblock') {
               if (prof[k] === true && !isAutoMode) next[k] = true;
            } else if (isAutoMode) {
               if (prof[k] === true) next[k] = true;
            } else {
               next[k] = prof[k];
            }
         }
      }
      config = next;
   }

   recomputeEffectiveConfig();

   function isZh() {
      return typeof FynexoI18n !== 'undefined'
         ? FynexoI18n.isZhLocale(config.language)
         : String(config.language || 'zh').toLowerCase().startsWith('zh');
   }

   function isMobilePlatform() {
      return !!__FNX_MOBILE_HOST;
   }

   function isInternalAny(u) {
      const s = String(u || (window.location && window.location.href) || '').trim().toLowerCase();
      return (
         s.startsWith('fynexo://') ||
         /^https?:\/\/fynexo\.localhost(?::\d+)?(?:[/?#]|$)/.test(s)
      );
   }

   function isInternalSettings(u) {
      const s = String(u || (window.location && window.location.href) || '').trim().toLowerCase();
      return s.startsWith('fynexo://settings') || s.includes('fynexo.localhost/settings');
   }

   function canonicalCurrentUrl() {
      try {
         const href = String((window.location && window.location.href) || '');
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/settings/i.test(href)) {
            return 'fynexo://settings';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/history/i.test(href)) {
            return 'fynexo://history';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/bookmarks/i.test(href)) {
            return 'fynexo://bookmarks';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/downloads/i.test(href)) {
            return 'fynexo://downloads';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/notes/i.test(href)) {
            return 'fynexo://notes';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?\/blocked/i.test(href)) {
            return 'fynexo://blocked';
         }
         if (/^https?:\/\/fynexo\.localhost(?::\d+)?(?:\/newtab|\/?$)/i.test(href)) {
            return 'fynexo://newtab';
         }
         return href;
      } catch (_) {
         return '';
      }
   }

   function sendIpc(payload) {
      try {
         if (!__fnxIpcPost && window.ipc && typeof window.ipc.postMessage === 'function') {
            __fnxIpcPost = window.ipc.postMessage.bind(window.ipc);
         }
         if (!__fnxIpcPost) return;
         const outgoing = Object.assign({}, payload, { __t: __FNX_IPC_TOKEN });
         __fnxIpcPost(__fnxJsonStringify(outgoing));
      } catch (_) {}
   }

   function requestHistoryNav(dir) {
      sendIpc({ type: dir === 'forward' ? 'GO_FORWARD' : 'GO_BACK' });
   }

   function copyTextToClipboard(text, msg) {
      try {
         if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(String(text || '')).catch(() => {});
         }
         if (msg) showHudToast(msg);
      } catch (_) {}
   }

   // Minimal Shadow DOM host mounted ONLY when an in-page tool or toast is needed
   let hostEl = null;
   let shadowRoot = null;
   let shellEl = null;
   let toastEl = null;
   let toastTimer = null;

   function ensureShadowHost() {
      if (shadowRoot && hostEl && hostEl.isConnected) return shadowRoot;
      const root = document.documentElement || document.body;
      if (!root) return null;
      hostEl = document.getElementById('__fynexo_host__');
      if (!hostEl) {
         hostEl = document.createElement('div');
         hostEl.id = '__fynexo_host__';
         hostEl.setAttribute('data-fynexo-role', 'content');
         root.appendChild(hostEl);
      }
      shadowRoot = hostEl.shadowRoot || hostEl.attachShadow({ mode: 'open' });
      if (!shadowRoot.getElementById('__fynexo_content_style__')) {
         const st = document.createElement('style');
         st.id = '__fynexo_content_style__';
         st.textContent = __FNX_CONTENT_CSS__;
         shadowRoot.appendChild(st);
      }
      shellEl = shadowRoot.getElementById('__fynexo_shell__');
      if (!shellEl) {
         shellEl = document.createElement('div');
         shellEl.id = '__fynexo_shell__';
         shadowRoot.appendChild(shellEl);
      }
      syncShadowThemeVars();
      return shadowRoot;
   }

   function syncShadowThemeVars() {
      if (!hostEl) return;
      const base = activeTheme || {};
      const custom =
         styles && styles.colors && styles.colors.use_custom_colors
            ? styles.colors
            : {};
      const pick = (k, alt, fallback) =>
         (custom[k] && String(custom[k]).trim()) ||
         (alt && custom[alt] && String(custom[alt]).trim()) ||
         (base[k] && String(base[k]).trim()) ||
         (alt && base[alt] && String(base[alt]).trim()) ||
         fallback;
      const bgHex = pick('bg', null, '#0b0c10');
      const panelHex = pick('panel', null, '#12141c');
      const rawAccentHex = pick('accent', null, '#7c86ff');
      const parseRgb = (hex) => {
         const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
         if (!m) return null;
         const n = parseInt(m[1], 16);
         return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      };
      const toHex = ([r, g, b]) =>
         '#' +
         [r, g, b]
            .map((v) =>
               Math.max(0, Math.min(255, Math.round(v)))
                  .toString(16)
                  .padStart(2, '0'),
            )
            .join('');
      const lumRgb = ([r, g, b]) => {
         const lin = (c) => {
            const v = c / 255;
            return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
         };
         return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const crRgb = (a, b) => {
         const la = lumRgb(a);
         const lb = lumRgb(b);
         return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      };
      const bgRgb = parseRgb(bgHex) || [11, 12, 16];
      const lightTheme =
         0.2126 * bgRgb[0] + 0.7152 * bgRgb[1] + 0.0722 * bgRgb[2] > 140;
      const clampContrast = (fgHex, bgH, minCr) => {
         const fg = parseRgb(fgHex);
         const bgC = parseRgb(bgH);
         if (!fg || !bgC || crRgb(fg, bgC) >= minCr) return fgHex;
         const target = lightTheme ? [12, 15, 24] : [238, 242, 252];
         let lo = 0;
         let hi = 1;
         for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) / 2;
            const mix = [
               fg[0] + (target[0] - fg[0]) * mid,
               fg[1] + (target[1] - fg[1]) * mid,
               fg[2] + (target[2] - fg[2]) * mid,
            ];
            if (crRgb(mix, bgC) >= minCr) hi = mid;
            else lo = mid;
         }
         return toHex([
            fg[0] + (target[0] - fg[0]) * hi,
            fg[1] + (target[1] - fg[1]) * hi,
            fg[2] + (target[2] - fg[2]) * hi,
         ]);
      };
      const accentHex = clampContrast(rawAccentHex, panelHex, 3.7);
      const accentRgb = parseRgb(accentHex);
      const onAccent =
         accentRgb && lumRgb(accentRgb) > 0.185 ? '#0b0e17' : '#ffffff';
      const vars = {
         '--fnx-bg': bgHex,
         '--fnx-panel': panelHex,
         '--fnx-surface': pick('surface', 'panel', '#171a24'),
         '--fnx-elevated': pick('elevated', null, '#1f2330'),
         '--fnx-border': pick('border', null, '#262b3a'),
         '--fnx-border-hover': pick('border_hover', 'borderHover', '#384056'),
         '--fnx-fg': pick('fg', null, '#f3f4f8'),
         '--fnx-secondary': pick('secondary', null, '#a6adbe'),
         '--fnx-muted': pick('muted', null, '#838ca3'),
         '--fnx-hover': pick('hover', null, '#222838'),
         '--fnx-accent': accentHex,
         '--fnx-accent-bg': pick('accent_bg', 'accentBg', '#20254b'),
         '--fnx-on-accent': onAccent,
      };
      const keys = Object.keys(vars);
      for (let i = 0; i < keys.length; i++) {
         hostEl.style.setProperty(keys[i], vars[keys[i]]);
      }
   }

   function showHudToast(msg) {
      if (!msg) return;
      const sr = ensureShadowHost();
      if (!sr || !shellEl) return;
      if (!toastEl || !toastEl.isConnected) {
         toastEl = document.createElement('div');
         toastEl.id = '__fynexo_hud_toast__';
         shellEl.appendChild(toastEl);
      }
      toastEl.textContent = String(msg);
      toastEl.style.display = 'inline-flex';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
         toastTimer = null;
         if (toastEl) toastEl.style.display = 'none';
      }, 2200);
   }

   // Lightweight Console & Network Capture Ring Buffers (SSE-safe, lazy body capture)
   const MAX_LOGS = 180;
   const MAX_NET = 160;
   const devConsoleLogs = [];
   const devNetLogs = [];
   let devDrawerOpen = false;
   let devDrawerEl = null;
   let devActiveTab = 'console';
   let devBodyEl = null;
   let devReplBarEl = null;

   function pushConsoleLog(level, args) {
      if (!devDrawerOpen) return;
      try {
         const parts = [];
         for (let i = 0; i < args.length; i++) {
            const a = args[i];
            if (typeof a === 'string') parts.push(a);
            else if (a instanceof Error) parts.push(a.stack || a.message || String(a));
            else {
               try {
                  parts.push(__fnxJsonStringify(a));
               } catch (_) {
                  parts.push(String(a));
               }
            }
         }
         devConsoleLogs.push({ level, time: new Date().toLocaleTimeString(), text: parts.join(' ') });
         if (devConsoleLogs.length > MAX_LOGS) devConsoleLogs.shift();
         if (devDrawerOpen && devActiveTab === 'console') renderDevDrawerBody();
      } catch (_) {}
   }

   const __fnxIsSensitiveAuthOrigin = (() => {
      try {
         const host = String((window.location && window.location.hostname) || '').toLowerCase();
         const path = String((window.location && window.location.pathname) || '').toLowerCase();
         if (!host) return false;
         if (
            host === 'accounts.google.com' ||
            host === 'login.microsoftonline.com' ||
            host === 'login.live.com' ||
            host === 'appleid.apple.com' ||
            host === 'open.weixin.qq.com' ||
            host === 'auth.alipay.com' ||
            host === 'x.com' ||
            host === 'twitter.com' ||
            host.endsWith('.x.com') ||
            host.endsWith('.twitter.com') ||
            host.startsWith('auth.') ||
            host.startsWith('login.') ||
            host.startsWith('sso.') ||
            host.startsWith('oauth.')
         ) {
            return true;
         }
         if (host === 'github.com' && (path.startsWith('/login') || path.startsWith('/session'))) {
            return true;
         }
         return false;
      } catch (_) {
         return false;
      }
   })();

   function ensureDevCaptureHooks() {
      if (__fnxIsInternalOriginInit || __fnxIsSensitiveAuthOrigin) return;
      if (!window.__fnx_console_hooked__) {
         window.__fnx_console_hooked__ = true;
         ['log', 'info', 'warn', 'error'].forEach((lvl) => {
            try {
               const orig = console[lvl];
               if (typeof orig === 'function') {
                  console[lvl] = function () {
                     if (devDrawerOpen) pushConsoleLog(lvl, arguments);
                     return orig.apply(this, arguments);
                  };
               }
            } catch (_) {}
         });
      }
      if (!window.__fnx_net_hooked__) {
         window.__fnx_net_hooked__ = true;
         try {
            const origFetch = window.fetch;
            if (typeof origFetch === 'function') {
               window.fetch = function (input, init) {
                  if (!devDrawerOpen) {
                     return origFetch.apply(this, arguments);
                  }
                  const started = Date.now();
                  const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
                  const url = typeof input === 'string' ? input : (input && input.url) || '';
                  return origFetch.apply(this, arguments).then(
                     (res) => {
                        devNetLogs.push({
                           method,
                           url,
                           status: res ? res.status : 0,
                           ms: Date.now() - started,
                        });
                        if (devNetLogs.length > MAX_NET) devNetLogs.shift();
                        if (devDrawerOpen && devActiveTab === 'network') renderDevDrawerBody();
                        return res;
                     },
                     (err) => {
                        devNetLogs.push({ method, url, status: 'ERR', ms: Date.now() - started });
                        if (devNetLogs.length > MAX_NET) devNetLogs.shift();
                        if (devDrawerOpen && devActiveTab === 'network') renderDevDrawerBody();
                        throw err;
                     },
                  );
               };
            }
            if (window.XMLHttpRequest && window.XMLHttpRequest.prototype) {
               const origOpen = window.XMLHttpRequest.prototype.open;
               const origSend = window.XMLHttpRequest.prototype.send;
               if (typeof origOpen === 'function' && typeof origSend === 'function') {
                  window.XMLHttpRequest.prototype.open = function (method, url) {
                     if (!devDrawerOpen) {
                        this.__fnx_xhr_meta = null;
                        return origOpen.apply(this, arguments);
                     }
                     this.__fnx_xhr_meta = { method: String(method || 'GET').toUpperCase(), url: String(url || '') };
                     return origOpen.apply(this, arguments);
                  };
                  window.XMLHttpRequest.prototype.send = function () {
                     const meta = this.__fnx_xhr_meta;
                     if (!devDrawerOpen || !meta) {
                        return origSend.apply(this, arguments);
                     }
                     const started = Date.now();
                     const onDone = (isErr) => {
                        devNetLogs.push({
                           method: meta.method,
                           url: meta.url,
                           status: isErr ? 'ERR' : (this.status || 0),
                           ms: Date.now() - started,
                        });
                        if (devNetLogs.length > MAX_NET) devNetLogs.shift();
                        if (devDrawerOpen && devActiveTab === 'network') renderDevDrawerBody();
                     };
                     this.addEventListener('loadend', () => onDone(this.status === 0), { once: true });
                     return origSend.apply(this, arguments);
                  };
               }
            }
         } catch (_) {}
      }
   }
   ensureDevCaptureHooks();

   // ScriptForge & Site Rules Engine
   const scriptForgeExecutedIds = Object.create(null);
   const scriptForgeMemStore = Object.create(null);
   const scriptForgeListeners = Object.create(null);
   let scriptForgeListenerSeq = 1;
   let scriptForgeCmdSeq = 1;
   let scriptForgeMenuCommands = [];
   let activePageScriptCount = 0;
   let siteRulesEl = null;
   let pageRulesEl = null;
   let reportContentPageMetaRef = null;
   let syncShieldPopoverUIRef = null;

   __FNX_SCRIPTFORGE__;

   __FNX_FORCE_DARK__;

   function isCurrentHostWhitelisted() {
      const host = String((window.location && window.location.hostname) || '').toLowerCase();
      if (!host || !Array.isArray(adblockWhitelist) || !adblockWhitelist.length) return false;
      for (let i = 0; i < adblockWhitelist.length; i++) {
         const w = String(adblockWhitelist[i] || '').toLowerCase();
         if (w && (host === w || host.endsWith('.' + w))) return true;
      }
      return false;
   }

   function getDetectedAdCount() {
      if (isInternalAny() || !config.adblock || isCurrentHostWhitelisted()) return 0;
      try {
         return document.querySelectorAll(
            'ins.adsbygoogle, [id^="google_ads_iframe"], .ad-container, .ad-banner, [data-ad-slot]',
         ).length;
      } catch (_) {
         return 0;
      }
   }

   let forceDarkFilterActive = false;
   let modalScrimEl = null;
   let lastModalScrimRaw = 'rgba(5, 6, 10, 0.54)';

   function applyPageRules(forceDarkRefresh) {
      const parent = document.documentElement || document.head || document.body;
      if (!parent) return;
      if (!pageRulesEl || !pageRulesEl.isConnected) {
         pageRulesEl = document.getElementById('__fynexo_page_rules__');
         if (!pageRulesEl) {
            pageRulesEl = document.createElement('style');
            pageRulesEl.id = '__fynexo_page_rules__';
            parent.appendChild(pageRulesEl);
         }
      }
      if (isInternalAny()) {
         pageRulesEl.textContent = '';
         return;
      }
      const host = String((window.location && window.location.hostname) || '').toLowerCase();
      const isLocalDev = isLocalDevHost(host);
      const isAuthSensitive = typeof __fnxIsSensitiveAuthOrigin === 'function' && __fnxIsSensitiveAuthOrigin();
      const siteOv = getCurrentSiteOverride();
      const siteDm = siteOv && siteOv.dark_mode ? String(siteOv.dark_mode).toLowerCase() : 'auto';
      const wantForceDark =
         isAuthSensitive
            ? false
            : siteDm === 'on'
              ? true
              : siteDm === 'off' || (isLocalDev && siteDm === 'auto')
                ? false
                : !!config.force_dark;

      const chunks = [];
      chunks.push('::highlight(fynexo-find){background:rgba(124,134,255,0.36);color:inherit;}');
      chunks.push('::highlight(fynexo-find-active){background:#7c86ff;color:#ffffff;}');
      if (config.reduce_animations || animationSpeed === 0) {
         chunks.push(
            '*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0.01ms!important;scroll-behavior:auto!important;}',
         );
      }
      if (scrollbarStyle === 'hidden') {
         chunks.push(
            'html,body,*{scrollbar-width:none!important;}*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}',
         );
      } else if (scrollbarStyle === 'thin') {
         chunks.push(
            'html,body,*{scrollbar-width:thin!important;}*::-webkit-scrollbar{width:7px!important;height:7px!important;}*::-webkit-scrollbar-thumb{background:rgba(130,140,165,0.45);border-radius:999px;}',
         );
      }
      const applyDarkFilter =
         wantForceDark &&
         !document.getElementById('__fynexo_json_viewer__') &&
         (siteDm === 'on' || !isPageAlreadyDark(!!forceDarkRefresh));
      forceDarkFilterActive = applyDarkFilter;
      if (applyDarkFilter) {
         chunks.push(
            'html:not([data-fynexo-internal]){filter:invert(0.92) hue-rotate(180deg)!important;background-color:#ffffff!important;min-height:100dvh!important;}' +
            'html:not([data-fynexo-internal]) #__fynexo_host__,html:not([data-fynexo-internal]) #__fynexo_json_viewer__,html:not([data-fynexo-internal]) #__fynexo_dev_ruler__,html:not([data-fynexo-internal]) #__fynexo_ab_badge__,html:not([data-fynexo-internal]) #__fynexo_inline_toast__,html:not([data-fynexo-internal]) #__fynexo_split_drop_zone__,html:not([data-fynexo-internal]) img,html:not([data-fynexo-internal]) video,html:not([data-fynexo-internal]) canvas,html:not([data-fynexo-internal]) iframe,html:not([data-fynexo-internal]) embed,html:not([data-fynexo-internal]) object,html:not([data-fynexo-internal]) svg image,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"],html:not([data-fynexo-internal]) svg[data-fnx-color-svg="1"]{filter:invert(1) hue-rotate(180deg)!important;}' +
            'html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] img,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] video,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] canvas,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] iframe,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] embed,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] object,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] svg image,html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] svg[data-fnx-color-svg="1"],html:not([data-fynexo-internal]) [data-fnx-bg-img="1"] [data-fnx-bg-img="1"],html:not([data-fynexo-internal]) svg[data-fnx-color-svg="1"] image,html:not([data-fynexo-internal]) svg[data-fnx-color-svg="1"] img{filter:none!important;}',
         );
      }
      syncForceDarkMediaObserver(applyDarkFilter);
      if (modalScrimEl && modalScrimEl.isConnected) {
         modalScrimEl.style.background = resolveEffectiveScrimBg(lastModalScrimRaw);
      }
      if (config.adblock !== false && !isLocalDev && !isAuthSensitive && !isCurrentHostWhitelisted()) {
         chunks.push(
            'ins.adsbygoogle,[id^="div-gpt-ad"],[id^="google_ads_iframe"],iframe[src*="doubleclick.net"],iframe[src*="googlesyndication.com"],.taboola-placeholder,.OUTBRAIN,ytd-ad-slot-renderer,ytd-in-feed-ad-layout-renderer,ytd-banner-promo-renderer,ytd-statement-banner-renderer,#player-ads,#masthead-ad,[data-ad-slot]{display:none!important;}',
         );
      }
      const cleanFont = String(config.page_font_family || '').replace(/[<>{};]/g, '').trim();
      if (cleanFont) {
         chunks.push(
            'body,p,article,main,section,li,td,th,dd,dt,blockquote,h1,h2,h3,h4,h5,h6{font-family:' +
               cleanFont +
               '!important;}',
         );
      }
      const minFs = Number(config.min_font_size) || 0;
      if (minFs >= 10 && minFs <= 24) {
         chunks.push(
            'html{font-size:max(100%,' + minFs + 'px)!important;}body,p,li,td,th,dd,dt,blockquote{font-size:max(1em,' + minFs + 'px);}',
         );
      }
      if (siteOv && siteOv.super_copy) {
         chunks.push(
            '*,*::before,*::after{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important;}',
         );
      }
      const next = chunks.join('\n');
      if (pageRulesEl.textContent !== next) pageRulesEl.textContent = next;
   }

   let lastContextMenuTarget = null;
   window.addEventListener(
      'contextmenu',
      (e) => {
         try {
            if (e && e.target && e.target.nodeType === 1) {
               lastContextMenuTarget = e.target;
            }
         } catch (_) {}
      },
      true,
   );

   // SuperCopy capture-phase event unlocker (per-site opt-in via Site Info Popover)
   if (!isInternalAny()) {
      ['copy', 'cut', 'paste', 'selectstart', 'contextmenu', 'dragstart'].forEach((evName) => {
         window.addEventListener(
            evName,
            (e) => {
               const ov = getCurrentSiteOverride();
               if (!ov || !ov.super_copy) return;
               // Stop page-level capture/bubble blockers without breaking Fynexo's own earlier listeners.
               e.stopImmediatePropagation();
               try {
                  if (document.body) {
                     document.body.oncopy = null;
                     document.body.onpaste = null;
                     document.body.oncontextmenu = null;
                     document.body.onselectstart = null;
                  }
                  document.oncopy = null;
                  document.onpaste = null;
                  document.oncontextmenu = null;
                  document.onselectstart = null;
               } catch (_) {}
            },
            true,
         );
      });

      // Shift + Click Link Peek (Arc / Zen style quick preview card)
      window.addEventListener(
         'click',
         (e) => {
            if (
               !e.shiftKey ||
               e.ctrlKey ||
               e.altKey ||
               e.metaKey ||
               e.button !== 0 ||
               e.defaultPrevented ||
               devRulerActive ||
               pickerActive
            ) {
               return;
            }
            const tgt = e.target;
            if (!tgt || tgt.nodeType !== 1) return;
            const tag = String(tgt.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tgt.isContentEditable) return;
            try {
               const sel = window.getSelection && window.getSelection();
               if (sel && String(sel.toString() || '').trim().length > 0) return;
            } catch (_) {}
            const anchor = typeof tgt.closest === 'function' ? tgt.closest('a[href]') : null;
            if (!anchor) return;
            const rawAttr = String(anchor.getAttribute('href') || '').trim();
            if (!rawAttr || rawAttr.startsWith('#') || /^javascript:/i.test(rawAttr)) return;
            const href = String(anchor.href || '').trim();
            if (!/^https?:\/\//i.test(href)) return;
            try {
               const cur = new URL(location.href);
               const dest = new URL(href);
               if (
                  dest.origin === cur.origin &&
                  dest.pathname === cur.pathname &&
                  dest.search === cur.search &&
                  dest.hash
               ) {
                  return;
               }
            } catch (_) {}
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'OPEN_LINK_PEEK', url: href });
         },
         true,
      );
   }

   function applySiteRules() {
      if (isInternalAny()) return;
      const engineOn = config.ext_userscript_engine !== false;
      if (!engineOn) {
         try {
            const gmStyles = document.querySelectorAll('style[data-fnx-gm-style]');
            for (let i = 0; i < gmStyles.length; i++) gmStyles[i].remove();
         } catch (_) {}
         scriptForgeMenuCommands = [];
         for (const k in scriptForgeExecutedIds) delete scriptForgeExecutedIds[k];
      }
      const host = String((window.location && window.location.hostname) || '').toLowerCase();
      const href = String((window.location && window.location.href) || '');
      let combinedCss = '';
      let matchedCount = 0;

      for (let i = 0; i < enabledRules.length; i++) {
         const r = enabledRules[i];
         if (!r || !r.enabled) continue;
         const jsText = String(r.js || '');
         const isPureBoostOrPicked =
            typeof r.id === 'string' && (r.id.startsWith('boost-') || r.id.startsWith('picked-'));
         if (!engineOn && !isPureBoostOrPicked) continue;
         const meta = jsText ? parseUserscriptMeta(jsText) : null;
         const matched = meta
            ? urlMatchesUserscriptMeta(href, meta)
            : domainMatchesRule(host, r.domain);
         if (!matched) continue;
         matchedCount++;
         if (r.css) combinedCss += '\n' + String(r.css);

         const execKey = String(r.id || r.name || i);
         if (engineOn && jsText.trim() && !scriptForgeExecutedIds[execKey]) {
            scriptForgeExecutedIds[execKey] = true;
            const runAt = (meta && meta.runAt) || 'document-end';
            const runRuleJs = () => {
               try {
                  const sb = createScriptForgeSandbox(r, meta);
                  const fn = new Function(
                     'unsafeWindow',
                     'GM',
                     'GM_info',
                     'GM_addStyle',
                     'GM_getValue',
                     'GM_setValue',
                     'GM_deleteValue',
                     'GM_listValues',
                     'GM_addValueChangeListener',
                     'GM_removeValueChangeListener',
                     'GM_setClipboard',
                     'GM_notification',
                     'GM_openInTab',
                     'GM_registerMenuCommand',
                     'GM_unregisterMenuCommand',
                     'GM_xmlhttpRequest',
                     'GM_log',
                     jsText,
                  );
                  fn.call(
                     sb.unsafeWindow,
                     sb.unsafeWindow,
                     sb.GM,
                     sb.GM_info,
                     sb.GM_addStyle,
                     sb.GM_getValue,
                     sb.GM_setValue,
                     sb.GM_deleteValue,
                     sb.GM_listValues,
                     sb.GM_addValueChangeListener,
                     sb.GM_removeValueChangeListener,
                     sb.GM_setClipboard,
                     sb.GM_notification,
                     sb.GM_openInTab,
                     sb.GM_registerMenuCommand,
                     sb.GM_unregisterMenuCommand,
                     sb.GM_xmlhttpRequest,
                     sb.GM_log,
                  );
               } catch (err) {
                  console.warn('[ScriptForge Userscript Error]:', (meta && meta.name) || r.name || r.id, err);
               }
            };
            if (runAt === 'document-start') runRuleJs();
            else if (runAt === 'document-body') {
               if (document.body) runRuleJs();
               else document.addEventListener('DOMContentLoaded', runRuleJs, { once: true });
            } else if (runAt === 'document-idle') {
               if (document.readyState === 'complete') setTimeout(runRuleJs, 0);
               else window.addEventListener('load', () => setTimeout(runRuleJs, 0), { once: true });
            } else if (document.readyState === 'loading') {
               document.addEventListener('DOMContentLoaded', runRuleJs, { once: true });
            } else {
               runRuleJs();
            }
         }
      }

      activePageScriptCount = matchedCount;
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(false);

      if (!combinedCss) {
         if (siteRulesEl && siteRulesEl.isConnected) siteRulesEl.remove();
         siteRulesEl = null;
         return;
      }
      const parent = document.head || document.documentElement || document.body;
      if (!parent) return;
      if (!siteRulesEl || !siteRulesEl.isConnected) {
         siteRulesEl = document.getElementById('__fynexo_site_rules__') || document.createElement('style');
         siteRulesEl.id = '__fynexo_site_rules__';
         if (!siteRulesEl.isConnected) parent.appendChild(siteRulesEl);
      }
      if (siteRulesEl.textContent !== combinedCss) siteRulesEl.textContent = combinedCss;
   }

   // Media Detection, Volume Boost & Universal Playback Speed (0.25x - 4.0x)
   let currentMediaEl = null;
   let mediaGainValue = 100;
   let mediaIsMuted = false;
   let mediaPlaybackRate = 1.0;
   let audioCtx = null;

   function applyMediaRate(rate) {
      const r = Math.max(0.25, Math.min(4.0, Math.round((Number(rate) || 1.0) * 100) / 100));
      mediaPlaybackRate = r;
      try {
         document.querySelectorAll('video, audio').forEach((m) => {
            if (Math.abs((m.playbackRate || 1) - r) > 0.005) m.playbackRate = r;
         });
      } catch (_) {}
   }

   function syncSiteMediaRate() {
      const ov = getCurrentSiteOverride();
      if (ov && typeof ov.media_rate === 'number' && ov.media_rate >= 0.25 && ov.media_rate <= 4.0) {
         applyMediaRate(ov.media_rate);
      } else if (mediaPlaybackRate !== 1.0) {
         applyMediaRate(mediaPlaybackRate);
      }
   }

   function isControllableMedia(el) {
      return !!(el && el.isConnected && (el.tagName === 'VIDEO' || el.tagName === 'AUDIO'));
   }

   function isDecorativeSilentVideo(el) {
      if (!el || el.tagName !== 'VIDEO') return false;
      if (!el.muted && (typeof el.volume !== 'number' || el.volume > 0)) return false;
      try {
         const r = el.getBoundingClientRect();
         if (r.width === 0 && r.height === 0) return true;
         if (el.muted && el.loop && (r.width < 120 || r.height < 80)) return true;
      } catch (_) {}
      return false;
   }

   function findActiveMedia() {
      try {
         const list = document.querySelectorAll('video, audio');
         let best = null;
         for (let i = 0; i < list.length; i++) {
            const m = list[i];
            if (isDecorativeSilentVideo(m)) continue;
            if (!m.paused && !m.ended) return m;
            if (!best && (m.readyState >= 1 || m.currentSrc || m.src)) best = m;
         }
         return best;
      } catch (_) {
         return null;
      }
   }

   function ensureMediaGainNode(mediaEl) {
      if (!mediaEl || mediaEl.__fnx_gain_node) return mediaEl ? mediaEl.__fnx_gain_node : null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
         if (!audioCtx) audioCtx = new AC();
         if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
         const src = audioCtx.createMediaElementSource(mediaEl);
         const gain = audioCtx.createGain();
         src.connect(gain);
         if (typeof audioCtx.createDynamicsCompressor === 'function') {
            const limiter = audioCtx.createDynamicsCompressor();
            limiter.threshold.value = -3;
            limiter.knee.value = 12;
            limiter.ratio.value = 12;
            limiter.attack.value = 0.003;
            limiter.release.value = 0.15;
            gain.connect(limiter);
            limiter.connect(audioCtx.destination);
         } else {
            gain.connect(audioCtx.destination);
         }
         mediaEl.__fnx_gain_node = gain;
         return gain;
      } catch (_) {
         return null;
      }
   }

   function applyMediaVolume(val) {
      const pct = Math.max(0, Math.min(300, Math.round(Number(val) || 0)));
      mediaGainValue = pct;
      const m = isControllableMedia(currentMediaEl) ? currentMediaEl : findActiveMedia();
      if (!m) return;
      currentMediaEl = m;
      m.muted = !!mediaIsMuted || !!isTabMutedState || pct === 0;
      if (pct <= 100) {
         m.volume = pct / 100;
         if (m.__fnx_gain_node) m.__fnx_gain_node.gain.value = 1;
      } else {
         m.volume = 1;
         const gain = ensureMediaGainNode(m);
         if (gain) gain.gain.value = pct / 100;
      }
   }

   function toggleLocalMediaPlayPause() {
      const m = isControllableMedia(currentMediaEl) ? currentMediaEl : findActiveMedia();
      if (!m) return;
      currentMediaEl = m;
      if (m.paused || m.ended) m.play().catch(() => {});
      else m.pause();
   }

   function applyTabMuted(muted) {
      isTabMutedState = !!muted;
      try {
         document.querySelectorAll('video, audio').forEach((m) => {
            m.muted = isTabMutedState || mediaIsMuted;
         });
      } catch (_) {}
   }

   // Pure-DOM Find Bar (Lazy-Mounted)
   let findBarEl = null;
   let findInputEl = null;
   let findCountEl = null;
   let findRanges = [];
   let findIdx = -1;
   let lastFindQuery = '';

   function syncFloatingBarsOffset() {
      if (trBarEl && trBarEl.isConnected) {
         const findOpen = !!(findBarEl && findBarEl.style.display === 'flex');
         trBarEl.style.top = findOpen ? '58px' : '12px';
      }
   }

   let lastFindCase = false;

   function reportFindResult(current, total) {
      sendIpc({ type: 'HUD_FIND_RESULT', current: current || 0, total: total || 0 });
   }

   function runHudFind(query, step, caseSensitive, close) {
      if (close) {
         clearFindHighlights();
         reportFindResult(0, 0);
         return;
      }
      const q = String(query || '');
      const cs = !!caseSensitive;
      if (!q || !document.body) {
         clearFindHighlights();
         reportFindResult(0, 0);
         return;
      }
      if (step && q === lastFindQuery && cs === lastFindCase && findRanges.length > 0) {
         const nextIdx = ((findIdx < 0 ? 0 : findIdx) + step + findRanges.length) % findRanges.length;
         const candidate = findRanges[nextIdx];
         if (candidate && candidate.startContainer && candidate.startContainer.isConnected) {
            findIdx = nextIdx;
            applyFindActiveRange(candidate);
            reportFindResult(findIdx + 1, findRanges.length);
            return;
         }
      }
      const prevIdx = findIdx;
      clearFindHighlights();
      lastFindQuery = q;
      lastFindCase = cs;
      const needle = cs ? q : q.toLowerCase();
      try {
         const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
         let node;
         while ((node = walker.nextNode())) {
            if (!node.nodeValue) continue;
            const parent = node.parentElement;
            if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/i.test(parent.tagName)) continue;
            if (parent.closest && parent.closest('#__fynexo_host__')) continue;
            const hay = cs ? node.nodeValue : node.nodeValue.toLowerCase();
            let pos = 0;
            while ((pos = hay.indexOf(needle, pos)) !== -1) {
               const r = document.createRange();
               r.setStart(node, pos);
               r.setEnd(node, pos + q.length);
               findRanges.push(r);
               pos += q.length;
               if (findRanges.length >= 600) break;
            }
            if (findRanges.length >= 600) break;
         }
      } catch (_) {}
      if (!findRanges.length) {
         reportFindResult(0, 0);
         return;
      }
      findIdx = step ? ((prevIdx < 0 ? 0 : prevIdx) + step + findRanges.length) % findRanges.length : 0;
      const cur = findRanges[findIdx];
      try {
         if (typeof Highlight === 'function' && typeof CSS !== 'undefined' && CSS.highlights) {
            CSS.highlights.set('fynexo-find', new Highlight(...findRanges));
         }
      } catch (_) {}
      applyFindActiveRange(cur);
      reportFindResult(findIdx + 1, findRanges.length);
   }

   // Debounced link-hover URL reporter for HUD bottom-left status pill
   let lastHoverUrl = '';
   let hoverTimer = null;
   function scheduleHoverUrl(url) {
      const next = String(url || '').trim();
      if (next === lastHoverUrl) return;
      if (hoverTimer) clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
         hoverTimer = null;
         if (next === lastHoverUrl) return;
         lastHoverUrl = next;
         sendIpc({ type: 'HOVER_LINK_URL', url: next });
      }, next ? 28 : 48);
   }
   document.addEventListener('pointerover', (ev) => {
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a || (a.closest && a.closest('#__fynexo_host__'))) {
         if (lastHoverUrl) scheduleHoverUrl('');
         return;
      }
      const href = a.href || '';
      scheduleHoverUrl(/^(https?:|mailto:|tel:|fynexo:)/i.test(href) ? href : '');
   }, true);
   document.addEventListener('pointerout', (ev) => {
      if (!ev.relatedTarget) scheduleHoverUrl('');
   }, true);
   window.addEventListener('blur', () => {
      if (lastHoverUrl) scheduleHoverUrl('');
   });

   function clearFindHighlights() {
      findRanges = [];
      findIdx = -1;
      lastFindQuery = '';
      try {
         if (typeof CSS !== 'undefined' && CSS.highlights) {
            CSS.highlights.delete('fynexo-find');
            CSS.highlights.delete('fynexo-find-active');
         }
      } catch (_) {}
   }

   function applyFindActiveRange(cur) {
      try {
         if (typeof Highlight === 'function' && typeof CSS !== 'undefined' && CSS.highlights) {
            CSS.highlights.set('fynexo-find-active', new Highlight(cur));
         }
         const rect = cur.getBoundingClientRect();
         if (rect.top < 40 || rect.bottom > window.innerHeight - 40) {
            window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior: 'smooth' });
         }
      } catch (_) {}
      if (findCountEl) findCountEl.textContent = `${findIdx + 1}/${findRanges.length}`;
   }

   function updateFindHighlight(step) {
      const q = findInputEl ? findInputEl.value : '';
      if (!q || !document.body) {
         clearFindHighlights();
         if (findCountEl) findCountEl.textContent = '0/0';
         return;
      }
      // O(1) stepping when query is unchanged and cached ranges are still attached
      if (step && q === lastFindQuery && findRanges.length > 0) {
         const nextIdx = ((findIdx < 0 ? 0 : findIdx) + step + findRanges.length) % findRanges.length;
         const candidate = findRanges[nextIdx];
         if (candidate && candidate.startContainer && candidate.startContainer.isConnected) {
            findIdx = nextIdx;
            applyFindActiveRange(candidate);
            return;
         }
      }
      const prevIdx = findIdx;
      clearFindHighlights();
      lastFindQuery = q;
      const lowerQ = q.toLowerCase();
      try {
         const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
         let node;
         while ((node = walker.nextNode())) {
            if (!node.nodeValue) continue;
            const parent = node.parentElement;
            if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/i.test(parent.tagName)) continue;
            if (parent.closest && parent.closest('#__fynexo_host__')) continue;
            const hay = node.nodeValue.toLowerCase();
            let pos = 0;
            while ((pos = hay.indexOf(lowerQ, pos)) !== -1) {
               const r = document.createRange();
               r.setStart(node, pos);
               r.setEnd(node, pos + q.length);
               findRanges.push(r);
               pos += q.length;
               if (findRanges.length >= 600) break;
            }
            if (findRanges.length >= 600) break;
         }
      } catch (_) {}

      if (!findRanges.length) {
         if (findCountEl) findCountEl.textContent = '0/0';
         return;
      }
      findIdx = step ? ((prevIdx < 0 ? 0 : prevIdx) + step + findRanges.length) % findRanges.length : 0;
      const cur = findRanges[findIdx];
      try {
         if (typeof Highlight === 'function' && typeof CSS !== 'undefined' && CSS.highlights) {
            CSS.highlights.set('fynexo-find', new Highlight(...findRanges));
         }
      } catch (_) {}
      applyFindActiveRange(cur);
   }

   function closeFindBar() {
      clearFindHighlights();
      if (findBarEl) findBarEl.style.display = 'none';
      syncFloatingBarsOffset();
   }

   function openFindBar() {
      if (isInternalSettings()) return;
      ensureShadowHost();
      if (!shellEl) return;
      if (!findBarEl) {
         findBarEl = document.createElement('div');
         findBarEl.id = '__fynexo_find_bar__';
         findInputEl = document.createElement('input');
         findInputEl.id = '__fynexo_find_input__';
         findInputEl.type = 'text';
         findInputEl.placeholder = isZh() ? '页面内查找...' : 'Find in page...';
         findCountEl = document.createElement('span');
         findCountEl.id = '__fynexo_find_count__';
         findCountEl.textContent = '0/0';

         const btnPrev = document.createElement('button');
         btnPrev.type = 'button';
         btnPrev.className = 'fnx-ca-btn';
         btnPrev.textContent = '↑';
         btnPrev.onclick = () => updateFindHighlight(-1);

         const btnNext = document.createElement('button');
         btnNext.type = 'button';
         btnNext.className = 'fnx-ca-btn';
         btnNext.textContent = '↓';
         btnNext.onclick = () => updateFindHighlight(1);

         const btnClose = document.createElement('button');
         btnClose.type = 'button';
         btnClose.className = 'fnx-ca-btn';
         btnClose.textContent = '×';
         btnClose.onclick = closeFindBar;

         let findDebounceTimer = null;
         findInputEl.addEventListener('input', () => {
            if (findDebounceTimer) {
               clearTimeout(findDebounceTimer);
               findDebounceTimer = null;
            }
            if (!findInputEl.value) {
               updateFindHighlight(0);
               return;
            }
            findDebounceTimer = setTimeout(() => {
               findDebounceTimer = null;
               updateFindHighlight(0);
            }, 120);
         });
         findInputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
               e.preventDefault();
               updateFindHighlight(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
               e.preventDefault();
               closeFindBar();
            }
         });

         findBarEl.append(findInputEl, findCountEl, btnPrev, btnNext, btnClose);
         shellEl.appendChild(findBarEl);
      }
      findBarEl.style.display = 'flex';
      syncFloatingBarsOffset();
      try {
         const sel = window.getSelection ? String(window.getSelection().toString() || '').trim() : '';
         if (sel && sel.length <= 80 && !sel.includes('\n')) {
            findInputEl.value = sel;
            updateFindHighlight(0);
         }
      } catch (_) {}
      findInputEl.focus();
      findInputEl.select();
   }

   // Pure-DOM Reader Mode (Lazy-Mounted)
   let isReaderOpen = false;
   let readerEl = null;
   let readerArtEl = null;
   let readerFontPx = Math.max(14, Math.min(28, Number(readerPrefs.font_size) || 18));
   let readerTheme = String(readerPrefs.theme || 'auto').toLowerCase();
   let cachedReaderable = false;

   function resolveReaderFontStack(raw) {
      const f = String(raw || 'sans').trim();
      const fl = f.toLowerCase();
      if (fl === 'serif') return "Georgia, 'Noto Serif SC', 'Songti SC', serif";
      if (fl === 'mono') return "'JetBrains Mono', Consolas, monospace";
      if (fl === 'sans' || !f) return "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif";
      return f.replace(/[<>{};]/g, '');
   }

   function isLightThemeBg(hex) {
      const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
      if (!m) return false;
      const n = parseInt(m[1], 16);
      return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 145;
   }

   function syncContentReaderTypography() {
      if (!readerEl) return;
      const th = ['paper', 'sepia', 'dark'].includes(readerTheme)
         ? readerTheme
         : isLightThemeBg(activeTheme && activeTheme.bg)
           ? 'paper'
           : 'dark';
      readerEl.className = th === 'paper' ? 'theme-paper' : th === 'sepia' ? 'theme-sepia' : '';
      if (readerArtEl) {
         const fs = Math.max(14, Math.min(28, Number(readerFontPx) || 18));
         const lh = Math.max(1.35, Math.min(2.3, Number(readerPrefs.line_height) || 1.75));
         const mw = Math.max(520, Math.min(1040, Number(readerPrefs.max_width) || 720));
         readerArtEl.style.fontSize = fs + 'px';
         readerArtEl.style.lineHeight = String(lh);
         readerArtEl.style.maxWidth = mw + 'px';
         readerArtEl.style.fontFamily = resolveReaderFontStack(readerPrefs.font_family);
      }
   }

   function detectReaderable() {
      if (isInternalAny() || !document.body) return false;
      try {
         const art = document.querySelector('article, main, [role="main"]');
         const target = art || document.body;
         const paras = target.querySelectorAll('p');
         let score = 0;
         for (let i = 0; i < paras.length && i < 60; i++) {
            if (paras[i].closest('nav, header, footer, aside, form')) continue;
            const t = (paras[i].textContent || '').trim();
            if (!t) continue;
            const cjk = (t.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
            score += t.length + cjk * 1.5;
            if (score >= 480) return true;
         }
         return false;
      } catch (_) {
         return false;
      }
   }

   let readerTtsSpeaking = false;
   let readerTtsRate = 1.0;
   let activeTtsUtterance = null;
   function stopReaderTts() {
      readerTtsSpeaking = false;
      activeTtsUtterance = null;
      if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
         try { window.speechSynthesis.cancel(); } catch (_) {}
      }
      if (shadowRoot) {
         const b = shadowRoot.getElementById('__fynexo_reader_tts__');
         if (b) {
            b.classList.remove('primary');
            b.textContent = isZh() ? '朗读' : 'Read';
         }
      }
   }
   function toggleReaderTts() {
      if (readerTtsSpeaking) {
         stopReaderTts();
         return;
      }
      const text = readerArtEl ? String(readerArtEl.innerText || readerArtEl.textContent || '').trim() : '';
      if (!text || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
         showHudToast(isZh() ? '当前设备暂不支持语音朗读' : 'Speech synthesis unavailable');
         return;
      }
      readerTtsSpeaking = true;
      const b = shadowRoot ? shadowRoot.getElementById('__fynexo_reader_tts__') : null;
      if (b) {
         b.classList.add('primary');
         b.textContent = isZh() ? '停止朗读' : 'Stop';
      }
      try {
         activeTtsUtterance = null;
         window.speechSynthesis.cancel();
         const utt = new window.SpeechSynthesisUtterance(text.slice(0, 24000));
         activeTtsUtterance = utt;
         utt.rate = readerTtsRate;
         utt.lang = /[\u4e00-\u9fff]/.test(text) ? 'zh-CN' : 'en-US';
         utt.onend = () => { if (activeTtsUtterance === utt) stopReaderTts(); };
         utt.onerror = () => { if (activeTtsUtterance === utt) stopReaderTts(); };
         window.speechSynthesis.speak(utt);
      } catch (_) {
         stopReaderTts();
      }
   }

   function saveOfflineHtmlSnapshot() {
      const zh = isZh();
      const cur = canonicalCurrentUrl();
      if (!cur || isInternalAny(cur)) return;
      try {
         const clone = document.documentElement.cloneNode(true);
         clone.querySelectorAll('#__fynexo_host__, script, noscript').forEach((n) => n.remove());
         let head = clone.querySelector('head');
         if (!head) {
            head = document.createElement('head');
            clone.insertBefore(head, clone.firstChild);
         }
         if (!head.querySelector('base')) {
            const base = document.createElement('base');
            base.href = cur;
            head.insertBefore(base, head.firstChild);
         }
         const html = '<!DOCTYPE html>\n' + clone.outerHTML;
         if (html.length > 12 * 1024 * 1024) {
            showHudToast(zh ? '页面内容过大（超过 12 MB），无法离线保存' : 'Page too large (> 12 MB) to save offline');
            return;
         }
         sendIpc({
            type: 'SAVE_OFFLINE_HTML',
            title: document.title || location.hostname || 'page',
            url: cur,
            html,
         });
      } catch (_) {
         showHudToast(zh ? '离线保存失败' : 'Failed to save offline archive');
      }
   }

   function closeReaderMode() {
      stopReaderTts();
      isReaderOpen = false;
      if (readerEl) readerEl.style.display = 'none';
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
   }

   function toggleReaderMode() {
      if (isInternalAny()) return;
      if (isReaderOpen) {
         closeReaderMode();
         return;
      }
      ensureShadowHost();
      if (!shellEl) return;
      if (!readerEl) {
         readerEl = document.createElement('div');
         readerEl.id = '__fynexo_reader__';
         shellEl.appendChild(readerEl);
      }
      readerEl.textContent = '';
      readerEl.className = readerTheme === 'paper' ? 'theme-paper' : readerTheme === 'sepia' ? 'theme-sepia' : '';

      const bar = document.createElement('div');
      bar.className = 'fnx-reader-bar';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = isZh() ? '阅读模式' : 'Reader Mode';
      const ctrls = document.createElement('div');
      ctrls.className = 'fnx-reader-ctrl';

      const makeBtn = (label, fn) => {
         const b = document.createElement('button');
         b.type = 'button';
         b.className = 'fnx-ca-btn';
         b.textContent = label;
         b.onclick = fn;
         return b;
      };
      const artBox = document.createElement('article');
      artBox.id = '__fynexo_reader_article__';
      readerArtEl = artBox;
      readerFontPx = Math.max(14, Math.min(28, Number(readerPrefs.font_size) || readerFontPx || 18));
      readerTheme = String(readerPrefs.theme || readerTheme || 'auto').toLowerCase();
      syncContentReaderTypography();

      const persistReaderPrefs = () => {
         sendIpc({ type: 'PATCH_HUD_PREFS', reader_prefs: readerPrefs });
      };
      const btnTts = makeBtn(isZh() ? '朗读' : 'Read', toggleReaderTts);
      btnTts.id = '__fynexo_reader_tts__';
      const fmtRate = (r) => (r % 1 === 0 ? r.toFixed(1) : String(r)) + 'x';
      const btnTtsRate = makeBtn(fmtRate(readerTtsRate), () => {
         const rates = [1.0, 1.25, 1.5, 2.0];
         readerTtsRate = rates[(rates.indexOf(readerTtsRate) + 1) % rates.length];
         btnTtsRate.textContent = fmtRate(readerTtsRate);
         if (readerTtsSpeaking) {
            stopReaderTts();
            toggleReaderTts();
         }
      });
      ctrls.append(
         btnTts,
         btnTtsRate,
         makeBtn('A-', () => {
            readerFontPx = Math.max(14, readerFontPx - 1);
            readerPrefs.font_size = readerFontPx;
            syncContentReaderTypography();
            persistReaderPrefs();
         }),
         makeBtn('A+', () => {
            readerFontPx = Math.min(28, readerFontPx + 1);
            readerPrefs.font_size = readerFontPx;
            syncContentReaderTypography();
            persistReaderPrefs();
         }),
         makeBtn(isZh() ? '深色' : 'Dark', () => {
            readerTheme = 'dark';
            readerPrefs.theme = 'dark';
            syncContentReaderTypography();
            persistReaderPrefs();
         }),
         makeBtn(isZh() ? '纸白' : 'Paper', () => {
            readerTheme = 'paper';
            readerPrefs.theme = 'paper';
            syncContentReaderTypography();
            persistReaderPrefs();
         }),
         makeBtn(isZh() ? '护眼' : 'Sepia', () => {
            readerTheme = 'sepia';
            readerPrefs.theme = 'sepia';
            syncContentReaderTypography();
            persistReaderPrefs();
         }),
         makeBtn(isZh() ? '退出' : 'Close', closeReaderMode),
      );
      bar.append(titleSpan, ctrls);

      const h1 = document.createElement('h1');
      const pageH1 = document.querySelector('h1');
      const h1Text = (pageH1 && pageH1.textContent.trim()) || document.title || '';
      h1.textContent = h1Text;
      const byline = document.createElement('div');
      byline.className = 'fnx-reader-byline';
      byline.textContent = window.location.hostname || '';
      artBox.append(h1, byline);

      const srcRoot = document.querySelector('article, main, [role="main"]') || document.body;
      if (srcRoot) {
         const nodes = srcRoot.querySelectorAll('h1, h2, h3, h4, p, pre, blockquote, ul, ol, img');
         let appended = 0;
         for (let i = 0; i < nodes.length && appended < 450; i++) {
            const node = nodes[i];
            if (!node || node.closest('#__fynexo_host__, nav, header, footer, aside, form, script, style, [role="navigation"]')) continue;
            const tag = node.tagName.toLowerCase();
            if (tag === 'img') {
               const src = String(node.currentSrc || node.getAttribute('src') || '').trim();
               if (!/^https?:\/\//i.test(src)) continue;
               const w = node.naturalWidth || node.width || 0;
               const h = node.naturalHeight || node.height || 0;
               if ((w > 0 && w < 140) || (h > 0 && h < 80)) continue;
               const im = document.createElement('img');
               im.src = src;
               im.alt = String(node.getAttribute('alt') || '');
               im.style.cssText = 'max-width:100%;height:auto;border-radius:8px;margin:14px 0;display:block;';
               artBox.appendChild(im);
               appended++;
               continue;
            }
            if (tag === 'ul' || tag === 'ol') {
               if (node.parentElement && node.parentElement.closest('ul, ol')) continue;
               const lis = Array.from(node.children || []).filter((c) => c.tagName === 'LI');
               if (!lis.length) continue;
               const listEl = document.createElement(tag);
               listEl.style.cssText = 'margin:0.8em 0 1em 1.4em;';
               for (let j = 0; j < lis.length && j < 80; j++) {
                  const liTxt = (lis[j].textContent || '').trim();
                  if (!liTxt) continue;
                  const li = document.createElement('li');
                  li.style.marginBottom = '0.35em';
                  li.textContent = liTxt;
                  listEl.appendChild(li);
               }
               if (listEl.children.length) {
                  artBox.appendChild(listEl);
                  appended++;
               }
               continue;
            }
            if ((tag === 'p' || tag === 'blockquote') && node.parentElement && node.parentElement.closest('li, blockquote')) continue;
            const txt = (node.textContent || '').trim();
            if (txt.length < 2) continue;
            if (tag === 'h1' && txt === h1Text) continue;
            const clone = document.createElement(tag === 'h1' ? 'h2' : tag);
            clone.textContent = txt;
            artBox.appendChild(clone);
            appended++;
         }
      }
      readerEl.append(bar, artBox);
      readerEl.style.display = 'flex';
      isReaderOpen = true;
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
   }

   // Visual Element Picker (Lazy-Mounted)
   let pickerActive = false;
   let pickerBoxEl = null;
   let pickerBarEl = null;
   let pickerSelEl = null;
   let pickerHoverTarget = null;
   let pickerSessionCss = '';

   function buildUniqueCssSelector(el) {
      if (!el || el.nodeType !== 1) return '';
      const esc = (s) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(s) : s.replace(/[^A-Za-z0-9_-]/g, '\\$&'));
      if (el.id && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(el.id)) return '#' + esc(el.id);
      const parts = [];
      let cur = el;
      for (let d = 0; cur && cur.nodeType === 1 && cur !== document.body && d < 5; d++) {
         let seg = cur.tagName.toLowerCase();
         if (cur.id && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(cur.id)) {
            parts.unshift('#' + esc(cur.id));
            break;
         }
         const cls = Array.from(cur.classList || [])
            .filter((c) => c && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(c))
            .slice(0, 2);
         if (cls.length) seg += '.' + cls.map(esc).join('.');
         const parent = cur.parentElement;
         if (parent) {
            const sameTagSibs = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
            if (sameTagSibs.length > 1) {
               const idx = sameTagSibs.indexOf(cur) + 1;
               if (idx > 0) seg += ':nth-of-type(' + idx + ')';
            }
         }
         parts.unshift(seg);
         const cand = parts.join(' > ');
         try {
            if (document.querySelectorAll(cand).length === 1) return cand;
         } catch (_) {}
         cur = parent;
      }
      return parts.join(' > ');
   }

   let pickerLockedTarget = null;
   let pickerChildStack = [];
   let pickerSelInputEl = null;
   let pickerMatchCountEl = null;
   let pickerConfirmWrapEl = null;
   let pickerPreviewActive = false;

   function updatePickerHighlight(el) {
      if (!el || !pickerBoxEl) return;
      const r = el.getBoundingClientRect();
      pickerBoxEl.style.display = 'block';
      pickerBoxEl.style.left = r.left + 'px';
      pickerBoxEl.style.top = r.top + 'px';
      pickerBoxEl.style.width = r.width + 'px';
      pickerBoxEl.style.height = r.height + 'px';
   }

   function setPickerPreview(sel, enable) {
      const existing = document.getElementById('__fynexo_picker_preview__');
      if (!enable || !sel) {
         if (existing) existing.remove();
         pickerPreviewActive = false;
         return;
      }
      const st = existing || document.createElement('style');
      st.id = '__fynexo_picker_preview__';
      st.textContent = sel + ' { display: none !important; }';
      (document.head || document.documentElement).appendChild(st);
      pickerPreviewActive = true;
   }

   function updatePickerCount(sel) {
      if (!pickerMatchCountEl) return;
      try {
         const n = sel ? document.querySelectorAll(sel).length : 0;
         pickerMatchCountEl.textContent = isZh() ? `${n} 个匹配` : `${n} match`;
      } catch (_) {
         pickerMatchCountEl.textContent = isZh() ? '无效选择器' : 'Invalid';
      }
   }

   function stopVisualElementPicker() {
      if (!pickerActive) return;
      pickerActive = false;
      pickerHoverTarget = null;
      pickerLockedTarget = null;
      pickerChildStack = [];
      setPickerPreview('', false);
      if (pickerBoxEl) pickerBoxEl.style.display = 'none';
      if (pickerBarEl) pickerBarEl.style.display = 'none';
      if (pickerConfirmWrapEl) pickerConfirmWrapEl.style.display = 'none';
      window.removeEventListener('mousemove', onPickerMove, true);
      window.removeEventListener('mousedown', onPickerSuppressDown, true);
      window.removeEventListener('pointerdown', onPickerSuppressDown, true);
      window.removeEventListener('click', onPickerClick, true);
      window.removeEventListener('keydown', onPickerKeydown, true);
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
   }

   function onPickerSuppressDown(e) {
      if (!pickerActive) return;
      const t = e.target;
      if (!t || t === hostEl || (t.closest && t.closest('#__fynexo_host__'))) return;
      e.preventDefault();
      e.stopPropagation();
   }

   function onPickerKeydown(e) {
      if (!pickerActive) return;
      if (e.key === 'Escape') {
         e.preventDefault();
         e.stopPropagation();
         stopVisualElementPicker();
      }
   }

   function onPickerMove(e) {
      if (!pickerActive || pickerLockedTarget) return;
      const t = e.target;
      if (!t || t === hostEl || (t.closest && t.closest('#__fynexo_host__'))) return;
      pickerHoverTarget = t;
      updatePickerHighlight(t);
      if (pickerSelEl) pickerSelEl.textContent = buildUniqueCssSelector(t);
   }

   function lockPickerTarget(el) {
      if (!el || el === document.body || el === document.documentElement) return;
      pickerLockedTarget = el;
      const sel = buildUniqueCssSelector(el);
      updatePickerHighlight(el);
      if (pickerSelEl) pickerSelEl.textContent = sel;
      if (pickerSelInputEl) pickerSelInputEl.value = sel;
      updatePickerCount(sel);
      if (pickerConfirmWrapEl) pickerConfirmWrapEl.style.display = 'flex';
      setPickerPreview('', false);
   }

   function onPickerClick(e) {
      if (!pickerActive) return;
      const t = e.target;
      if (!t || t === hostEl || (t.closest && t.closest('#__fynexo_host__'))) return;
      e.preventDefault();
      e.stopPropagation();
      pickerChildStack = [];
      lockPickerTarget(t);
   }

   function startVisualElementPicker() {
      if (isInternalAny()) return;
      if (pickerActive) {
         stopVisualElementPicker();
         return;
      }
      ensureShadowHost();
      if (!shellEl) return;
      if (!pickerBoxEl) {
         pickerBoxEl = document.createElement('div');
         pickerBoxEl.id = '__fynexo_picker_box__';
         shellEl.appendChild(pickerBoxEl);
      }
      if (!pickerBarEl) {
         pickerBarEl = document.createElement('div');
         pickerBarEl.id = '__fynexo_picker_bar__';
         pickerBarEl.style.flexWrap = 'wrap';
         pickerBarEl.style.maxWidth = '560px';

         const lbl = document.createElement('span');
         lbl.textContent = isZh() ? '点选要永久屏蔽的页面元素' : 'Click element to block permanently';
         pickerSelEl = document.createElement('span');
         pickerSelEl.id = '__fynexo_picker_sel__';

         pickerConfirmWrapEl = document.createElement('div');
         pickerConfirmWrapEl.style.cssText = 'display:none;align-items:center;gap:6px;width:100%;margin-top:6px;flex-wrap:wrap;';

         pickerSelInputEl = document.createElement('input');
         pickerSelInputEl.type = 'text';
         pickerSelInputEl.style.cssText = 'flex:1 1 200px;min-width:140px;height:26px;padding:0 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.16);background:rgba(0,0,0,0.35);color:inherit;font-family:monospace;font-size:11px;outline:none;';
         pickerSelInputEl.addEventListener('input', () => {
            const v = pickerSelInputEl.value.trim();
            updatePickerCount(v);
            if (pickerPreviewActive) setPickerPreview(v, true);
         });

         pickerMatchCountEl = document.createElement('span');
         pickerMatchCountEl.style.cssText = 'font-size:11px;opacity:0.75;white-space:nowrap;';

         const upBtn = document.createElement('button');
         upBtn.type = 'button';
         upBtn.className = 'fnx-ca-btn';
         upBtn.textContent = isZh() ? '扩大 ↑' : 'Parent ↑';
         upBtn.onclick = () => {
            if (pickerLockedTarget && pickerLockedTarget.parentElement && pickerLockedTarget.parentElement !== document.body) {
               pickerChildStack.push(pickerLockedTarget);
               lockPickerTarget(pickerLockedTarget.parentElement);
            }
         };

         const downBtn = document.createElement('button');
         downBtn.type = 'button';
         downBtn.className = 'fnx-ca-btn';
         downBtn.textContent = isZh() ? '缩小 ↓' : 'Child ↓';
         downBtn.onclick = () => {
            if (pickerChildStack.length > 0) {
               lockPickerTarget(pickerChildStack.pop());
            }
         };

         const prevBtn = document.createElement('button');
         prevBtn.type = 'button';
         prevBtn.className = 'fnx-ca-btn';
         prevBtn.textContent = isZh() ? '预览' : 'Preview';
         prevBtn.onclick = () => {
            const sel = (pickerSelInputEl && pickerSelInputEl.value.trim()) || '';
            setPickerPreview(sel, !pickerPreviewActive);
         };

         const blockBtn = document.createElement('button');
         blockBtn.type = 'button';
         blockBtn.className = 'fnx-ca-btn';
         blockBtn.style.cssText = 'background:var(--fnx-accent,#6366f1);color:var(--fnx-on-accent,#fff);border-color:transparent;font-weight:600;';
         blockBtn.textContent = isZh() ? '永久屏蔽' : 'Block';
         blockBtn.onclick = () => {
            const sel = (pickerSelInputEl && pickerSelInputEl.value.trim()) || '';
            if (sel) {
               sendIpc({ type: 'ADBLOCK_ADD_COSMETIC_RULE', selector: sel });
            }
            stopVisualElementPicker();
         };

         pickerConfirmWrapEl.append(pickerSelInputEl, pickerMatchCountEl, upBtn, downBtn, prevBtn, blockBtn);

         const cancelBtn = document.createElement('button');
         cancelBtn.type = 'button';
         cancelBtn.className = 'fnx-ca-btn';
         cancelBtn.textContent = isZh() ? '取消 (Esc)' : 'Cancel (Esc)';
         cancelBtn.onclick = stopVisualElementPicker;

         pickerBarEl.append(lbl, pickerSelEl, cancelBtn, pickerConfirmWrapEl);
         shellEl.appendChild(pickerBarEl);
      }
      pickerLockedTarget = null;
      pickerChildStack = [];
      if (pickerConfirmWrapEl) pickerConfirmWrapEl.style.display = 'none';
      pickerBarEl.style.display = 'flex';
      pickerActive = true;
      window.addEventListener('mousemove', onPickerMove, true);
      window.addEventListener('mousedown', onPickerSuppressDown, true);
      window.addEventListener('pointerdown', onPickerSuppressDown, true);
      window.addEventListener('click', onPickerClick, true);
      window.addEventListener('keydown', onPickerKeydown, true);
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
   }

   // Lazy DevDrawer (Mounted ONLY when opened)
   function renderDevDrawerBody() {
      if (!devBodyEl) return;
      devBodyEl.textContent = '';
      if (devReplBarEl) devReplBarEl.style.display = devActiveTab === 'console' ? 'flex' : 'none';
      if (devActiveTab === 'console') {
         for (let i = 0; i < devConsoleLogs.length; i++) {
            const item = devConsoleLogs[i];
            const row = document.createElement('div');
            row.className = 'fnx-dev-row ' + item.level;
            row.textContent = `[${item.time}] [${item.level.toUpperCase()}] ${item.text}`;
            devBodyEl.appendChild(row);
         }
      } else if (devActiveTab === 'network') {
         for (let i = 0; i < devNetLogs.length; i++) {
            const n = devNetLogs[i];
            const row = document.createElement('div');
            row.className = 'fnx-dev-row' + (n.status === 'ERR' || n.status >= 400 ? ' error' : '');
            row.textContent = `${n.method} [${n.status}] ${n.ms}ms  ${n.url}`;
            devBodyEl.appendChild(row);
         }
      } else {
         const row = document.createElement('div');
         row.className = 'fnx-dev-row';
         row.textContent = `URL: ${window.location.href}\nTitle: ${document.title}\nNodes: ${document.getElementsByTagName('*').length}\nScripts: ${activePageScriptCount}`;
         devBodyEl.appendChild(row);
      }
   }

   function toggleDevDrawer(force) {
      ensureDevCaptureHooks();
      ensureShadowHost();
      if (!shellEl) return;
      if (!devDrawerEl) {
         devDrawerEl = document.createElement('div');
         devDrawerEl.id = '__fynexo_dev_drawer__';
         const head = document.createElement('div');
         head.className = 'fnx-dev-head';
         const tabs = document.createElement('div');
         tabs.className = 'fnx-dev-tabs';
         const tabBtns = {};
         ['console', 'network', 'info'].forEach((tKey) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'fnx-dev-tab' + (tKey === devActiveTab ? ' active' : '');
            b.textContent = tKey.toUpperCase();
            b.onclick = () => {
               devActiveTab = tKey;
               Object.keys(tabBtns).forEach((k) => tabBtns[k].classList.toggle('active', k === tKey));
               renderDevDrawerBody();
            };
            tabBtns[tKey] = b;
            tabs.appendChild(b);
         });
         const right = document.createElement('div');
         right.className = 'fnx-dev-tabs';
         const clrBtn = document.createElement('button');
         clrBtn.type = 'button';
         clrBtn.className = 'fnx-ca-btn';
         clrBtn.textContent = isZh() ? '清空' : 'Clear';
         clrBtn.onclick = () => {
            if (devActiveTab === 'console') devConsoleLogs.length = 0;
            else if (devActiveTab === 'network') devNetLogs.length = 0;
            renderDevDrawerBody();
         };
         const popBtn = document.createElement('button');
         popBtn.type = 'button';
         popBtn.className = 'fnx-ca-btn';
         popBtn.textContent = isZh() ? '独立窗口' : 'Pop-out';
         popBtn.title = isZh() ? '在新窗口中打开原生 WebView2 DevTools' : 'Open native DevTools window';
         popBtn.onclick = () => sendIpc({ type: 'OPEN_DEVTOOLS', force_window: true });
         const clsBtn = document.createElement('button');
         clsBtn.type = 'button';
         clsBtn.className = 'fnx-ca-btn';
         clsBtn.textContent = '×';
         clsBtn.onclick = () => {
            devDrawerOpen = false;
            devDrawerEl.style.display = 'none';
            if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
         };
         if (isMobilePlatform()) {
            right.append(clrBtn, clsBtn);
         } else {
            right.append(clrBtn, popBtn, clsBtn);
         }
         head.append(tabs, right);

         devBodyEl = document.createElement('div');
         devBodyEl.className = 'fnx-dev-body';

         devReplBarEl = document.createElement('div');
         devReplBarEl.className = 'fnx-dev-repl';
         const replInput = document.createElement('input');
         replInput.type = 'text';
         replInput.placeholder = isZh() ? '执行 JS 表达式（需开启设置中 Allow Page Eval）' : 'Run JS expression (requires Allow Page Eval)';
         replInput.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            const code = replInput.value.trim();
            if (!code) return;
            replInput.value = '';
            if (!config.allow_page_eval) {
               pushConsoleLog('warn', [isZh() ? '已拦截：请在「设置 -> 常规」开启「抽屉控制台求值与远程调试」' : 'Blocked: enable Dev Drawer JS Eval in Settings -> General']);
               return;
            }
            try {
               const res = window.eval(code);
               pushConsoleLog('log', ['=>', res]);
            } catch (err) {
               pushConsoleLog('error', [err]);
            }
         });
         devReplBarEl.appendChild(replInput);

         devDrawerEl.append(head, devBodyEl, devReplBarEl);
         shellEl.appendChild(devDrawerEl);
      }
      devDrawerOpen = force !== undefined ? !!force : !devDrawerOpen;
      devDrawerEl.style.display = devDrawerOpen ? 'flex' : 'none';
      if (devDrawerOpen) renderDevDrawerBody();
      if (typeof reportContentPageMetaRef === 'function') reportContentPageMetaRef(true);
   }

   function clearCurrentSiteStorageLocal() {
      try { window.localStorage && window.localStorage.clear(); } catch (_) {}
      try { window.sessionStorage && window.sessionStorage.clear(); } catch (_) {}
      try {
         const cookies = String(document.cookie || '').split(';');
         for (let i = 0; i < cookies.length; i++) {
            const name = cookies[i].split('=')[0].trim();
            if (name) {
               document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';
            }
         }
      } catch (_) {}
      showHudToast(isZh() ? '已清除当前站点本地存储' : 'Cleared site storage');
   }

   function performHardCacheBustReload() {
      const tasks = [];
      try {
         if (window.caches && typeof window.caches.keys === 'function') {
            tasks.push(
               window.caches.keys().then((keys) => Promise.all(keys.map((k) => window.caches.delete(k)))).catch(() => {}),
            );
         }
      } catch (_) {}
      try {
         if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistrations === 'function') {
            tasks.push(
               navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((r) => r.unregister()))).catch(() => {}),
            );
         }
      } catch (_) {}
      const doReload = () => {
         try {
            window.location.reload();
         } catch (_) {
            sendIpc({ type: 'RELOAD' });
         }
      };
      if (!tasks.length) {
         doReload();
         return;
      }
      Promise.race([Promise.all(tasks), new Promise((r) => setTimeout(r, 450))]).then(doReload, doReload);
   }

   function isEventInsideHud(e) {
      if (!e || !hostEl) return false;
      try {
         if (typeof e.composedPath === 'function') {
            return e.composedPath().includes(hostEl);
         }
         return e.target === hostEl || (e.target && hostEl.contains(e.target));
      } catch (_) {
         return false;
      }
   }

   function triggerProgress() {}

   // Built-in Opt-In Extensions (YouTube Ad Skipper, GitHub Harmonizer, Mouse Gestures)
   __FNX_EXTENSIONS__;

   function syncExtensions() {
      if (!isInternalAny() && config.ext_mouse_gestures !== false) {
         ensureShadowHost();
      }
      try { if (typeof syncYouTubeAdSkipper === 'function') syncYouTubeAdSkipper(); } catch (_) {}
      try { if (typeof syncGithubDrawerHarmonizer === 'function') syncGithubDrawerHarmonizer(); } catch (_) {}
      try { if (typeof syncMouseGestures === 'function') syncMouseGestures(); } catch (_) {}
   }

   // Keybinding Matcher
   function matchesKeybind(e, combo) {
      if (!combo || typeof combo !== 'string') return false;
      const parts = combo.toLowerCase().split('+').map((s) => s.trim()).filter(Boolean);
      if (!parts.length) return false;
      const wantCtrl = parts.includes('ctrl') || parts.includes('cmd') || parts.includes('meta');
      const wantShift = parts.includes('shift');
      const wantAlt = parts.includes('alt');
      const wantKey = parts[parts.length - 1];
      if (!!(e.ctrlKey || e.metaKey) !== wantCtrl) return false;
      if (!!e.shiftKey !== wantShift) return false;
      if (!!e.altKey !== wantAlt) return false;
      const evKey = String(e.key || '').toLowerCase();
      if (wantKey === 'plus' || wantKey === '=') return evKey === '=' || evKey === '+';
      if (wantKey === 'minus' || wantKey === '-') return evKey === '-' || evKey === '_';
      return evKey === wantKey;
   }

   function isEditableTarget(t) {
      if (!t || t.nodeType !== 1) return false;
      const tag = t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!t.isContentEditable) return true;
      try {
         if (typeof t.closest === 'function' && t.closest('[contenteditable="true"], [contenteditable=""], [role="textbox"], .monaco-editor, .CodeMirror')) {
            return true;
         }
      } catch (_) {}
      return false;
   }

   // Scroll Sync & Restore
   let lastSentScrollY = -1;
   let scrollSyncTimer = null;
   function flushScrollSync() {
      if (isInternalAny()) return;
      const y = Math.max(0, Math.round(window.scrollY || 0));
      if (Math.abs(y - lastSentScrollY) < 12) return;
      lastSentScrollY = y;
      sendIpc({ type: 'SAVE_SCROLL', scroll_y: y });
   }

   window.addEventListener(
      'scroll',
      () => {
         if (scrollSyncTimer) return;
         scrollSyncTimer = setTimeout(() => {
            scrollSyncTimer = null;
            flushScrollSync();
         }, 450);
      },
      { passive: true },
   );
   window.addEventListener('pagehide', () => {
      flushScrollSync();
      if (readerTtsSpeaking) stopReaderTts();
   }, { passive: true });

   // Content Page Meta Reporter -> HUD WebView
   let pageMetaTimer = null;
   let lastPageMetaJson = '';

   function buildContentPageMeta() {
      const curUrl = canonicalCurrentUrl();
      const internal = isInternalAny(curUrl);
      const activeMedia = !internal
         ? isControllableMedia(currentMediaEl)
            ? currentMediaEl
            : findActiveMedia()
         : null;
      const hasMedia = !!activeMedia;
      let mediaTitle = '';
      if (hasMedia) {
         try {
            const pageH1 = document.querySelector('h1.ytd-watch-metadata, h1.title, h1');
            mediaTitle = (pageH1 && pageH1.textContent.trim()) || document.title || '';
         } catch (_) {}
      }
      return {
         url: curUrl || '',
         readerable: !!config.ext_reader_mode && !internal && !!cachedReaderable,
         reader_open: !!isReaderOpen,
         dev_drawer_open: !!devDrawerOpen,
         picker_active: !!pickerActive,
         has_media: hasMedia,
         media_paused: hasMedia ? !!(activeMedia.paused || activeMedia.ended) : true,
         media_title: mediaTitle,
         media_muted: !!mediaIsMuted,
         media_gain: Number(mediaGainValue) || 100,
         media_rate: Number(mediaPlaybackRate) || 1.0,
         blocked_ads: !internal ? getDetectedAdCount() : 0,
         script_count: Number(activePageScriptCount) || 0,
         sf_commands:
            !internal && Array.isArray(scriptForgeMenuCommands)
               ? scriptForgeMenuCommands.map((c) => ({
                    id: c.id,
                    caption: c.caption,
                    scriptName: c.scriptName || '',
                 }))
               : [],
         page_is_dark: !internal && isPageAlreadyDark(),
         media_resources: !internal ? (() => {
            const seen = new Set();
            const res = [];
            const push = (kind, u, label) => {
               const s = String(u || '').trim();
               if (!s || !/^https?:\/\//i.test(s) || seen.has(s) || res.length >= 8) return;
               seen.add(s);
               res.push({ kind, url: s, label: String(label || s.split('/').pop() || s).slice(0, 48) });
            };
            try {
               document.querySelectorAll('video, audio').forEach((m) => {
                  const k = m.tagName === 'AUDIO' ? 'AUDIO' : 'VIDEO';
                  if (m.currentSrc) push(k, m.currentSrc, m.title);
                  if (m.src) push(k, m.src, m.title);
                  m.querySelectorAll('source[src]').forEach((s) => push(k, s.src, ''));
               });
               document.querySelectorAll('img[src]').forEach((img) => {
                  if (res.length >= 8) return;
                  if ((img.naturalWidth || 0) >= 480 && (img.naturalHeight || 0) >= 320) {
                     push('IMG', img.currentSrc || img.src, img.alt || `${img.naturalWidth}x${img.naturalHeight}`);
                  }
               });
            } catch (_) {}
            return res;
         })() : [],
      };
   }

   function sendContentPageMetaNow(force) {
      pageMetaTimer = null;
      if (isBackgroundParked) return;
      const meta = buildContentPageMeta();
      const payload = { type: 'CONTENT_PAGE_META', meta };
      const json = __fnxJsonStringify(payload);
      if (!force && json === lastPageMetaJson) return;
      lastPageMetaJson = json;
      sendIpc(payload);
   }

   reportContentPageMetaRef = function (force) {
      if (force) {
         if (pageMetaTimer) {
            clearTimeout(pageMetaTimer);
            pageMetaTimer = null;
         }
         sendContentPageMetaNow(true);
         return;
      }
      if (pageMetaTimer) return;
      pageMetaTimer = setTimeout(() => sendContentPageMetaNow(false), 80);
   };

   function detectNsfwMetaTag() {
      try {
         const metas = document.querySelectorAll('meta[name="rating" i], meta[name="RATING"]');
         for (let i = 0; i < metas.length; i++) {
            const c = String(metas[i].getAttribute('content') || '').trim().toLowerCase();
            if (!c) continue;
            if (c.indexOf('rta-5042') !== -1) return true;
            if (/^(adult|mature|18\+|restricted|rta)$/i.test(c)) return true;
            if (/(?:^|[\s,;/|])(adult|mature|18\+|rta-5042)(?:$|[\s,;/|])/i.test(c)) return true;
         }
      } catch (_) {}
      return false;
   }

   // Title & SPA URL Sync
   let lastSentTitle = '';
   let lastSentUrl = '';
   let lastSentNsfwMeta = false;
   function reportTitleAndUrl(force) {
      const curUrl = canonicalCurrentUrl();
      const curTitle = String(document.title || '').trim();
      const nsfwMeta = detectNsfwMetaTag();
      if (!force && curTitle === lastSentTitle && curUrl === lastSentUrl && nsfwMeta === lastSentNsfwMeta) return;
      lastSentTitle = curTitle;
      lastSentUrl = curUrl;
      lastSentNsfwMeta = nsfwMeta;
      sendIpc({ type: 'UPDATE_TAB_TITLE', title: curTitle, url: curUrl, nsfw_meta: nsfwMeta });
      reportContentPageMetaRef(false);
   }

   if (!isInternalAny() && window.history) {
      ['pushState', 'replaceState'].forEach((m) => {
         try {
            const orig = window.history[m];
            if (typeof orig === 'function') {
               window.history[m] = function () {
                  const r = orig.apply(this, arguments);
                  setTimeout(() => {
                     applyPageRules(true);
                     applySiteRules();
                     reportTitleAndUrl(false);
                  }, 40);
                  return r;
               };
            }
         } catch (_) {}
      });
      window.addEventListener('popstate', () => {
         setTimeout(() => {
            applyPageRules(true);
            applySiteRules();
            reportTitleAndUrl(false);
         }, 40);
      });
   }

   // Media Play/Pause State Sync
   let lastMediaPlaying = false;
   function checkMediaPlaybackState() {
      const m = findActiveMedia();
      const playing = !!(m && !m.paused && !m.ended);
      if (playing) currentMediaEl = m;
      if (mediaPlaybackRate !== 1.0) applyMediaRate(mediaPlaybackRate);
      if (playing !== lastMediaPlaying) {
         lastMediaPlaying = playing;
         sendIpc({ type: 'UPDATE_TAB_MEDIA_STATE', playing });
      }
      reportContentPageMetaRef(false);
   }
   document.addEventListener('play', checkMediaPlaybackState, true);
   document.addEventListener('playing', checkMediaPlaybackState, true);
   document.addEventListener('loadedmetadata', () => {
      if (mediaPlaybackRate !== 1.0) applyMediaRate(mediaPlaybackRate);
   }, true);
   document.addEventListener('pause', checkMediaPlaybackState, true);
   document.addEventListener('ended', checkMediaPlaybackState, true);
   document.addEventListener('emptied', checkMediaPlaybackState, true);
   window.addEventListener('yt-navigate-finish', () => setTimeout(checkMediaPlaybackState, 250), { passive: true });

   // Dismiss HUD Popovers on Content Click & Fullscreen Top-Edge Peek
   let lastPointerSentAt = 0;
   window.addEventListener(
      'pointerdown',
      () => {
         const now = Date.now();
         if (now - lastPointerSentAt > 60) {
            lastPointerSentAt = now;
            sendIpc({ type: 'CONTENT_POINTER_DOWN' });
         }
      },
      { capture: true, passive: true },
   );

   let lastRemotePeekAt = 0;
   window.addEventListener(
      'mousemove',
      (e) => {
         if (!isFullscreen) return;
         if (e.clientY <= 4) {
            const now = Date.now();
            if (now - lastRemotePeekAt > 250) {
               lastRemotePeekAt = now;
               sendIpc({ type: 'HUD_ACTION', action: 'fullscreen_peek' });
            }
         }
      },
      { passive: true },
   );

   // Keyboard Shortcuts
   window.addEventListener(
      'keydown',
      (e) => {
         if (window.__fynexo_recording_keybind__) return;
         if (e.isComposing || e.keyCode === 229) return;
         if (e.key === 'Escape') {
            if (selCtxEl && selCtxEl.style.display !== 'none') {
               hideSelectionContextMenu();
               return;
            }
            if (selPopEl && selPopEl.style.display === 'flex') {
               hideSelectionBubble();
               return;
            }
            if (pickerActive) {
               stopVisualElementPicker();
               return;
            }
            if (findBarEl && findBarEl.style.display === 'flex') {
               closeFindBar();
               return;
            }
            if (isReaderOpen) {
               closeReaderMode();
               return;
            }
            if (devDrawerOpen) {
               toggleDevDrawer();
               return;
            }
            if (isFullscreen) {
               sendIpc({ type: 'TOGGLE_FULLSCREEN', force: false });
               return;
            }
            sendIpc({ type: 'HUD_ACTION', action: 'dismiss_overlays' });
            return;
         }

         const editable = isEditableTarget(e.target);
         const hasMod = e.ctrlKey || e.metaKey || e.altKey;
         if (
            editable &&
            !hasMod &&
            e.key !== 'F3' &&
            e.key !== 'F5' &&
            e.key !== 'F6' &&
            e.key !== 'F11' &&
            e.key !== 'F12'
         ) {
            return;
         }

         if (
            matchesKeybind(e, keybinds.omnibox) ||
            (e.altKey &&
               !e.ctrlKey &&
               !e.shiftKey &&
               (e.key || '').toLowerCase() === 'd') ||
            (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && e.key === 'F6')
         ) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'open_omnibox' });
            return;
         }
         if (
            (e.ctrlKey || e.metaKey) &&
            !e.altKey &&
            ((!e.shiftKey && (e.key || '').toLowerCase() === 'k') ||
               (e.shiftKey && (e.key || '').toLowerCase() === 'p'))
         ) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'open_command_palette' });
            return;
         }
         if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && e.key === 'F5') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'RELOAD' });
            return;
         }
         if (matchesKeybind(e, keybinds.reopen_closed_tab)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'REOPEN_CLOSED_TAB' });
            return;
         }
         if (matchesKeybind(e, keybinds.new_incognito_window || 'Ctrl+Shift+N')) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'NEW_WINDOW', incognito: true });
            return;
         }
         if (matchesKeybind(e, keybinds.new_window || 'Ctrl+N')) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'NEW_WINDOW', incognito: false });
            return;
         }
         if (matchesKeybind(e, keybinds.new_tab)) {
            e.preventDefault();
            e.stopPropagation();
            flushScrollSync();
            sendIpc({ type: 'NEW_TAB' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'w') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'request_window_close' });
            return;
         }
         if (
            matchesKeybind(e, keybinds.close_tab) ||
            ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === 'F4')
         ) {
            e.preventDefault();
            e.stopPropagation();
            if (tabState.active_id) sendIpc({ type: 'CLOSE_TAB', id: tabState.active_id });
            return;
         }
         const cycleRelativeTab = (step) => {
            if (Array.isArray(tabState.tabs) && tabState.tabs.length > 1) {
               const curIdx = tabState.tabs.findIndex((t) => t.id === tabState.active_id);
               const nextIdx = (curIdx + step + tabState.tabs.length) % tabState.tabs.length;
               flushScrollSync();
               sendIpc({ type: 'SWITCH_TAB', id: tabState.tabs[nextIdx].id });
            }
         };
         if (
            matchesKeybind(e, keybinds.prev_tab) ||
            ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === 'PageUp')
         ) {
            e.preventDefault();
            e.stopPropagation();
            cycleRelativeTab(-1);
            return;
         }
         if (
            matchesKeybind(e, keybinds.next_tab) ||
            ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === 'PageDown') ||
            (String(keybinds.next_tab || '').toLowerCase() === 'ctrl+tab' && e.ctrlKey && e.shiftKey && e.key === 'Tab')
         ) {
            e.preventDefault();
            e.stopPropagation();
            cycleRelativeTab(e.shiftKey ? -1 : 1);
            return;
         }
         if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === 'Home') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'NAVIGATE', url: config.homepage || 'fynexo://newtab' });
            return;
         }
         if (
            ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'r') ||
            ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key === 'F5')
         ) {
            e.preventDefault();
            e.stopPropagation();
            performHardCacheBustReload();
            return;
         }
         if (matchesKeybind(e, keybinds.reload)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'RELOAD' });
            return;
         }
         if (matchesKeybind(e, keybinds.go_back)) {
            e.preventDefault();
            e.stopPropagation();
            requestHistoryNav('back');
            return;
         }
         if (matchesKeybind(e, keybinds.go_forward)) {
            e.preventDefault();
            e.stopPropagation();
            requestHistoryNav('forward');
            return;
         }
         if (matchesKeybind(e, keybinds.toggle_side_panel)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_side_panel' });
            return;
         }
         if (matchesKeybind(e, keybinds.pin_tab)) {
            e.preventDefault();
            e.stopPropagation();
            if (tabState.active_id) sendIpc({ type: 'TOGGLE_PIN_TAB', id: tabState.active_id });
            return;
         }
         if (matchesKeybind(e, keybinds.mute_tab)) {
            e.preventDefault();
            e.stopPropagation();
            if (tabState.active_id) sendIpc({ type: 'TOGGLE_MUTE_TAB', id: tabState.active_id });
            return;
         }
         if (matchesKeybind(e, keybinds.boss_key || 'Alt+Shift+H')) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'BOSS_KEY_TOGGLE' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'd') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'save_workspace_prompt' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'o') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' });
            return;
         }
         if (matchesKeybind(e, keybinds.bookmark_page)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_bookmark' });
            return;
         }
         if (
            !isInternalSettings() &&
            ((!e.ctrlKey && !e.metaKey && !e.altKey && e.key === 'F3') ||
               ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key || '').toLowerCase() === 'g'))
         ) {
            e.preventDefault();
            e.stopPropagation();
            if (findBarEl && findBarEl.style.display === 'flex') {
               updateFindHighlight(e.shiftKey ? -1 : 1);
            } else {
               openFindBar();
            }
            return;
         }
         if (matchesKeybind(e, keybinds.find_in_page) && !isInternalSettings()) {
            e.preventDefault();
            e.stopPropagation();
            openFindBar();
            return;
         }
         if (matchesKeybind(e, keybinds.reader_mode) && !isInternalAny()) {
            e.preventDefault();
            e.stopPropagation();
            toggleReaderMode();
            return;
         }
         if (matchesKeybind(e, keybinds.force_dark)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_force_dark' });
            return;
         }
         if (matchesKeybind(e, keybinds.fullscreen)) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'TOGGLE_FULLSCREEN' });
            return;
         }
         if (matchesKeybind(e, keybinds.preferences)) {
            e.preventDefault();
            e.stopPropagation();
            flushScrollSync();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_preferences' });
            return;
         }
         if (
            matchesKeybind(e, keybinds.devtools) ||
            ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'i')
         ) {
            e.preventDefault();
            e.stopPropagation();
            if (String(config.devtools_mode || 'docked').toLowerCase() === 'drawer') {
               toggleDevDrawer();
            } else {
               sendIpc({ type: 'OPEN_DEVTOOLS' });
            }
            return;
         }
         if (matchesKeybind(e, keybinds.dev_drawer)) {
            e.preventDefault();
            e.stopPropagation();
            toggleDevDrawer();
            return;
         }
         if (matchesKeybind(e, keybinds.zoom_in)) {
            e.preventDefault();
            e.stopPropagation();
            const zIn = Math.min(2.5, Number(((Number(config.default_zoom) || 1.0) + 0.1).toFixed(1)));
            config.default_zoom = zIn;
            rawBaseConfig.default_zoom = zIn;
            sendIpc({ type: 'SET_ZOOM', delta: 0.1 });
            return;
         }
         if (matchesKeybind(e, keybinds.zoom_out)) {
            e.preventDefault();
            e.stopPropagation();
            const zOut = Math.max(0.5, Number(((Number(config.default_zoom) || 1.0) - 0.1).toFixed(1)));
            config.default_zoom = zOut;
            rawBaseConfig.default_zoom = zOut;
            sendIpc({ type: 'SET_ZOOM', delta: -0.1 });
            return;
         }
         if (matchesKeybind(e, keybinds.zoom_reset)) {
            e.preventDefault();
            e.stopPropagation();
            config.default_zoom = 1.0;
            rawBaseConfig.default_zoom = 1.0;
            sendIpc({ type: 'SET_ZOOM', zoom: 1.0 });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && /^[1-9]$/.test(e.key || '')) {
            const len = Array.isArray(tabState.tabs) ? tabState.tabs.length : 0;
            if (len > 0) {
               const idx = e.key === '9' ? len - 1 : Math.min(len - 1, Number(e.key) - 1);
               const targetTab = tabState.tabs[idx];
               if (targetTab && targetTab.id !== tabState.active_id) {
                  e.preventDefault();
                  e.stopPropagation();
                  flushScrollSync();
                  sendIpc({ type: 'SWITCH_TAB', id: targetTab.id });
               }
            }
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 'p') {
            e.preventDefault();
            e.stopPropagation();
            try { window.print(); } catch (_) {}
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 'h') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'open_history' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 'j') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_downloads' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'a') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'open_tab_search' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 's') {
            if (!isInternalAny()) {
               e.preventDefault();
               e.stopPropagation();
               sendIpc({ type: 'SAVE_PAGE_PDF' });
               return;
            }
         }
         if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 'u') {
            const cur = canonicalCurrentUrl();
            if (/^https?:\/\//i.test(cur)) {
               e.preventDefault();
               e.stopPropagation();
               sendIpc({ type: 'NEW_TAB', url: 'view-source:' + cur });
               return;
            }
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'open_clear_data' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'b') {
            e.preventDefault();
            e.stopPropagation();
            sendIpc({ type: 'HUD_ACTION', action: 'toggle_bookmarks_bar' });
            return;
         }
         if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key || '').toLowerCase() === 'c') {
            const sel = window.getSelection ? String(window.getSelection()) : '';
            if (!sel) {
               e.preventDefault();
               e.stopPropagation();
               sendIpc({ type: 'HUD_ACTION', action: 'copy_url' });
            }
         }
      },
      true,
   );

   let wheelZoomTimer = null;
   let wheelZoomAccumDelta = 0;
   window.addEventListener(
      'wheel',
      (e) => {
         if (!(e.ctrlKey || e.metaKey) || e.altKey || !e.deltaY) return;
         e.preventDefault();
         const step = e.deltaY < 0 ? 0.1 : -0.1;
         wheelZoomAccumDelta = Number((wheelZoomAccumDelta + step).toFixed(1));
         const cur = Number(config.default_zoom) || 1.0;
         const next = Math.max(0.5, Math.min(2.5, Number((cur + step).toFixed(1))));
         config.default_zoom = next;
         rawBaseConfig.default_zoom = next;
         if (wheelZoomTimer) clearTimeout(wheelZoomTimer);
         wheelZoomTimer = setTimeout(() => {
            const d = wheelZoomAccumDelta;
            wheelZoomAccumDelta = 0;
            wheelZoomTimer = null;
            if (d) sendIpc({ type: 'SET_ZOOM', delta: d });
         }, 55);
      },
      { passive: false, capture: true },
   );

   // Apply Runtime Payload Helper
   function applyRuntimePayload(rtPayload) {
      if (!rtPayload) return;
      if (rtPayload.config) {
         rawBaseConfig = Object.assign({}, DEFAULT_CONTENT_CONFIG, rawBaseConfig, rtPayload.config);
         recomputeEffectiveConfig();
      }
      if (rtPayload.styles) styles = rtPayload.styles;
      if (rtPayload.reader || (rtPayload.styles && rtPayload.styles.reader)) {
         readerPrefs = Object.assign({}, readerPrefs, rtPayload.reader || rtPayload.styles.reader);
         readerFontPx = Math.max(14, Math.min(28, Number(readerPrefs.font_size) || 18));
         readerTheme = String(readerPrefs.theme || 'auto').toLowerCase();
         if (isReaderOpen) syncContentReaderTypography();
      }
      if (rtPayload.scrollbar_style !== undefined || (rtPayload.styles && rtPayload.styles.tokens)) {
         scrollbarStyle = String(
            rtPayload.scrollbar_style !== undefined
               ? rtPayload.scrollbar_style
               : (rtPayload.styles.tokens && rtPayload.styles.tokens.scrollbar_style) || 'default',
         ).toLowerCase();
      }
      if (rtPayload.animation_speed !== undefined || (rtPayload.styles && rtPayload.styles.tokens)) {
         const rawSpd =
            rtPayload.animation_speed !== undefined
               ? rtPayload.animation_speed
               : rtPayload.styles.tokens && rtPayload.styles.tokens.animation_speed;
         if (Number.isFinite(Number(rawSpd))) animationSpeed = Number(rawSpd);
      }
      if (rtPayload.active_theme) activeTheme = Object.assign(activeTheme, rtPayload.active_theme);
      if (rtPayload.keybinds) keybinds = Object.assign({}, DEFAULT_KEYBINDS, rtPayload.keybinds);
      if (Array.isArray(rtPayload.enabled_rules)) enabledRules = rtPayload.enabled_rules;
      else if (Array.isArray(rtPayload.site_rules)) {
         enabledRules = rtPayload.site_rules.filter((r) => r && r.enabled);
      }
      if (Array.isArray(rtPayload.adblock_whitelist)) adblockWhitelist = rtPayload.adblock_whitelist;
      if (Array.isArray(rtPayload.popup_allowed)) popupAllowedDomains = rtPayload.popup_allowed;
      syncShadowThemeVars();
      applyPageRules(true);
      applySiteRules();
      syncSiteMediaRate();
      syncExtensions();
      if (isInternalAny() && typeof window.__fynexo_on_settings_runtime__ === 'function') {
         window.__fynexo_on_settings_runtime__(rtPayload);
      }
      reportContentPageMetaRef(false);
   }

   // Rust -> JS Authenticated Bridges
   exposeBridge('__fynexo_boot_sync__', function (rtPayload, tabsPayload) {
      if (tabsPayload) tabState = tabsPayload;
      applyRuntimePayload(rtPayload);
      bootSyncDone = true;
      if (typeof onBootSyncDoneCb === 'function') onBootSyncDoneCb();
   });
   exposeBridge('__fynexo_set_runtime__', function (payload) {
      applyRuntimePayload(payload);
   });
   exposeBridge('__fynexo_set_config__', function (newCfg) {
      if (newCfg) {
         rawBaseConfig = Object.assign({}, DEFAULT_CONTENT_CONFIG, rawBaseConfig, newCfg);
         recomputeEffectiveConfig();
         applyPageRules(true);
         applySiteRules();
         syncExtensions();
         reportContentPageMetaRef(false);
      }
   });
   exposeBridge('__fynexo_set_tabs__', function (state) {
      if (state) tabState = state;
      reportContentPageMetaRef(false);
   });
   exposeBridge('__fynexo_set_fullscreen__', function (full) {
      isFullscreen = !!full;
   });
   exposeBridge('__fynexo_restore_scroll__', function (targetY) {
      const y = Number(targetY) || 0;
      if (y <= 24 || isInternalAny()) return;
      let tries = 0;
      const attempt = () => {
         window.scrollTo(0, y);
         if (Math.abs((window.scrollY || 0) - y) > 40 && ++tries < 6) {
            setTimeout(attempt, 180);
         }
      };
      attempt();
   });
   exposeBridge('__fnx_set_tab_muted__', applyTabMuted);
   exposeBridge('__fnx_set_background__', function (isBg) {
      isBackgroundParked = !!isBg;
      if (!isBackgroundParked) reportContentPageMetaRef(true);
   });
   exposeBridge('__fynexo_request_reveal_frame__', function () {
      const sendReady = () => sendIpc({ type: 'TAB_PAINT_READY' });
      if (typeof window.requestAnimationFrame === 'function') {
         window.requestAnimationFrame(() => window.requestAnimationFrame(sendReady));
      } else {
         sendReady();
      }
   });
   exposeBridge('__fynexo_on_resource_stats__', function (stats) {
      if (isInternalSettings() && typeof window.__fynexo_on_settings_perf__ === 'function') {
         window.__fynexo_on_settings_perf__(stats);
      }
   });
   exposeBridge('__fynexo_on_search_suggestions__', function (payload) {
      if (isInternalAny() && typeof window.__fynexo_on_newtab_suggestions__ === 'function') {
         window.__fynexo_on_newtab_suggestions__(payload);
      }
   });
   // In-Place Page Translator (CORS-free via Rust WinInet backend, bilingual or replace)
   const trOriginals = new Map();
   let trActive = false;
   let trMode = 'bilingual';
   let trTargetLang = '';
   let trReqSeq = 1;
   let trActiveReqIds = new Set();
   let trPendingBatches = 0;
   let trBarEl = null;
   let trStatusEl = null;
   let trModeBtn = null;
   let trLangSel = null;

   function ensureTranslateStyle() {
      if (document.getElementById('__fynexo_tr_css__')) return;
      const st = document.createElement('style');
      st.id = '__fynexo_tr_css__';
      st.textContent =
         '.fnx-tr-bi{display:block;margin-top:3px;padding-left:8px;border-left:2px solid #7c86ff;opacity:0.9;font-size:0.94em;line-height:1.5;}';
      (document.head || document.documentElement).appendChild(st);
   }

   function restoreTranslatedPage(silent) {
      trActive = false;
      trActiveReqIds.clear();
      trPendingBatches = 0;
      trOriginals.forEach((rec, el) => {
         try {
            if (!el || !el.isConnected) return;
            if (rec.biEl && rec.biEl.parentNode) rec.biEl.remove();
            if (rec.replaced) el.textContent = rec.origText;
            el.removeAttribute('data-fnx-tr-id');
         } catch (_) {}
      });
      trOriginals.clear();
      if (trBarEl) trBarEl.style.display = 'none';
      if (!silent) showHudToast(isZh() ? '已还原网页原文' : 'Restored original page');
   }

   function ensureTranslateBar() {
      const sr = ensureShadowHost();
      if (!sr || !shellEl) return null;
      if (trBarEl && trBarEl.isConnected) return trBarEl;
      const bar = document.createElement('div');
      bar.id = '__fynexo_tr_bar__';
      bar.style.cssText =
         'position:fixed;top:12px;right:14px;z-index:2147483645;display:none;align-items:center;gap:6px;padding:6px 10px;border-radius:10px;background:var(--fnx-panel);border:1px solid var(--fnx-border-hover);box-shadow:0 10px 28px rgba(0,0,0,0.36);color:var(--fnx-fg);font-size:12px;font-family:system-ui,sans-serif;pointer-events:auto;';
      const status = document.createElement('span');
      status.style.cssText = 'font-weight:600;white-space:nowrap;';
      const sel = document.createElement('select');
      sel.style.cssText =
         'height:24px;padding:0 6px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:11.5px;cursor:pointer;';
      [
         ['zh-CN', '简体中文'],
         ['zh-TW', '繁體中文'],
         ['en', 'English'],
         ['ja', '日本語'],
         ['ko', '한국어'],
      ].forEach(([v, lbl]) => {
         const o = document.createElement('option');
         o.value = v;
         o.textContent = lbl;
         sel.appendChild(o);
      });
      sel.onchange = () => {
         trTargetLang = sel.value;
         startInPlaceTranslate(trTargetLang);
      };
      const btnStyle =
         'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:11.5px;cursor:pointer;';
      const modeBtn = document.createElement('button');
      modeBtn.type = 'button';
      modeBtn.style.cssText = btnStyle;
      modeBtn.onclick = () => {
         trMode = trMode === 'bilingual' ? 'replace' : 'bilingual';
         applyTranslatedMode();
      };
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.style.cssText = btnStyle;
      closeBtn.textContent = isZh() ? '还原' : 'Restore';
      closeBtn.onclick = () => restoreTranslatedPage(false);
      bar.appendChild(status);
      bar.appendChild(sel);
      bar.appendChild(modeBtn);
      bar.appendChild(closeBtn);
      shellEl.appendChild(bar);
      trBarEl = bar;
      trStatusEl = status;
      trModeBtn = modeBtn;
      trLangSel = sel;
      return bar;
   }

   function applyTranslatedMode() {
      const zh = isZh();
      if (trModeBtn) {
         trModeBtn.textContent = trMode === 'bilingual' ? (zh ? '双语' : 'Bilingual') : (zh ? '仅译文' : 'Replace');
      }
      trOriginals.forEach((rec, el) => {
         if (!el || !el.isConnected || !rec.translated) return;
         if (trMode === 'replace') {
            if (rec.biEl && rec.biEl.parentNode) rec.biEl.remove();
            rec.biEl = null;
            el.textContent = rec.translated;
            rec.replaced = true;
         } else {
            if (rec.replaced) {
               el.textContent = rec.origText;
               rec.replaced = false;
            }
            if (!rec.biEl || !rec.biEl.isConnected) {
               const sp = document.createElement('span');
               sp.className = 'fnx-tr-bi';
               sp.textContent = rec.translated;
               el.appendChild(sp);
               rec.biEl = sp;
            } else {
               rec.biEl.textContent = rec.translated;
            }
         }
      });
   }

   function collectTranslatableBlocks() {
      const skip = /^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|INPUT|SELECT|OPTION|SVG|MATH|KBD|SAMP)$/;
      const nodes = document.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th,blockquote,figcaption,dt,dd');
      const out = [];
      for (let i = 0; i < nodes.length && out.length < 220; i++) {
         const el = nodes[i];
         if (!el || el.closest('#__fynexo_host__,code,pre,nav,footer,script,style')) continue;
         if (el.querySelector('p,h1,h2,h3,h4,h5,h6,blockquote,ul,ol,table')) continue;
         let bad = false;
         let p = el;
         while (p && p !== document.body) {
            if (skip.test(p.tagName || '')) { bad = true; break; }
            p = p.parentElement;
         }
         if (bad) continue;
         const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
         if (txt.length < 3 || txt.length > 1600) continue;
         if (/^[\d\s.,:%$€£¥+\-*/=<>()[\]{}|\\/_#@!?~`^&]+$/.test(txt)) continue;
         out.push([el, txt]);
      }
      return out;
   }

   function startInPlaceTranslate(targetLang) {
      if (isInternalAny()) return;
      restoreTranslatedPage(true);
      ensureTranslateStyle();
      const lang = String(targetLang || (isZh() ? 'zh-CN' : 'en'));
      trTargetLang = lang;
      trActive = true;
      const bar = ensureTranslateBar();
      if (bar) {
         bar.style.display = 'inline-flex';
         syncFloatingBarsOffset();
         if (trLangSel) trLangSel.value = lang;
         if (trStatusEl) trStatusEl.textContent = isZh() ? '正在翻译…' : 'Translating...';
         if (trModeBtn) trModeBtn.textContent = trMode === 'bilingual' ? (isZh() ? '双语' : 'Bilingual') : (isZh() ? '仅译文' : 'Replace');
      }
      const blocks = collectTranslatableBlocks();
      if (blocks.length === 0) {
         if (trStatusEl) trStatusEl.textContent = isZh() ? '无可翻译正文' : 'No text found';
         return;
      }
      const idMap = [];
      for (let i = 0; i < blocks.length; i++) {
         const id = i + 1;
         const [el, txt] = blocks[i];
         el.setAttribute('data-fnx-tr-id', String(id));
         trOriginals.set(el, { id, origText: txt, translated: '', biEl: null, replaced: false });
         idMap.push({ id, text: txt });
      }
      const chunkSize = 24;
      trPendingBatches = Math.ceil(idMap.length / chunkSize);
      for (let i = 0; i < idMap.length; i += chunkSize) {
         const rid = trReqSeq++;
         trActiveReqIds.add(rid);
         sendIpc({
            type: 'TRANSLATE_BATCH',
            req_id: rid,
            target_lang: lang,
            items: idMap.slice(i, i + chunkSize),
         });
      }
   }

   // Selection Floating Bubble (Translate + Lang Picker / Search + Engine Picker / Open Link / Offline Converter / Copy)
   // plus Windows Dual-WebView Right-Click Selection Context Menu
   let selPopEl = null;
   let selResEl = null;
   let selConvEl = null;
   let selEngRowEl = null;
   let selTrBarEl = null;
   let selTrLangSel = null;
   let selCtxEl = null;
   let selTextCache = '';
   let selUrlCache = '';
   let selTrReqId = 0;

   const SEL_TR_LANGS = [
      { id: 'auto', zh: '自动', en: 'Auto' },
      { id: 'zh-CN', zh: '简体中文', en: 'ZH-CN' },
      { id: 'zh-TW', zh: '繁體中文', en: 'ZH-TW' },
      { id: 'en', zh: 'English', en: 'EN' },
      { id: 'ja', zh: '日本語', en: 'JA' },
      { id: 'ko', zh: '한국어', en: 'KO' },
   ];

   function getSavedSelTrLang() {
      const v = String((config && config.selection_translate_lang) || 'auto');
      if (SEL_TR_LANGS.some((l) => l.id === v)) return v;
      return 'auto';
   }

   function resolveSelTargetLang(txt, pref) {
      if (pref && pref !== 'auto') return pref;
      const hasCjk = /[\u4e00-\u9fff]/.test(txt);
      return hasCjk ? 'en' : 'zh-CN';
   }

   function fillSearchTemplate(tpl, rawQuery) {
      const q = encodeURIComponent(String(rawQuery || ''));
      const t = String(tpl || 'https://www.google.com/search?q={query}');
      if (t.includes('{query}')) return t.replace(/\{query\}/g, q);
      if (t.includes('{q}')) return t.replace(/\{q\}/g, q);
      if (t.includes('%s')) return t.replace(/%s/g, q);
      return t + (t.includes('?') ? '&q=' : '?q=') + q;
   }

   function getActiveSearchEngineObj() {
      const engines = Array.isArray(config.search_engines) ? config.search_engines : [];
      const activeId = String(config.search_engine || 'google');
      return (
         engines.find((x) => x && x.id === activeId) ||
         engines[0] || {
            id: 'google',
            name: 'Google',
            url: 'https://www.google.com/search?q={query}',
         }
      );
   }

   function getQuickSearchEngineList() {
      const out = [];
      const seen = new Set();
      const pushEng = (id, name, url) => {
         const k = String(name || id).toLowerCase();
         if (!url || seen.has(k)) return;
         seen.add(k);
         out.push({ id, name, url });
      };
      const configured = Array.isArray(config.search_engines) ? config.search_engines : [];
      for (let i = 0; i < configured.length; i++) {
         const e = configured[i];
         if (e && e.name && e.url) pushEng(e.id || e.name, e.name, e.url);
      }
      pushEng('google', 'Google', 'https://www.google.com/search?q={query}');
      pushEng('bing', 'Bing', 'https://www.bing.com/search?q={query}');
      pushEng('baidu', 'Baidu', 'https://www.baidu.com/s?wd={query}');
      pushEng('bilibili', 'Bilibili', 'https://search.bilibili.com/all?keyword={query}');
      pushEng('github', 'GitHub', 'https://github.com/search?q={query}');
      pushEng('wikipedia', 'Wikipedia', 'https://en.wikipedia.org/w/index.php?search={query}');
      return out.slice(0, 8);
   }

   function detectNavigableUrlFromSelection(txt) {
      const s = String(txt || '').trim();
      if (!s || s.length > 320 || /\s/.test(s)) return '';
      if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s)) return s;
      if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|dev|app|ai|cn|co|jp|uk|de|fr|me|tv|gg|edu|gov|info|xyz|cc|top|site|wiki|rs|sh|so|to)(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(s)) {
         return 'https://' + s;
      }
      return '';
   }

   function isSelectionTextEligible(txt) {
      if (!txt || txt.length > 600) return false;
      if (/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(txt)) return txt.length >= 1;
      return txt.length >= 2;
   }

   function evaluateSelectionConversion(rawTxt) {
      const s = String(rawTxt || '').trim();
      if (!s || s.length > 64) return null;
      const fmt = (n, d) => {
         const v = Number(n.toFixed(d == null ? 2 : d));
         return String(v);
      };

      // 1. Hex Color (#RGB or #RRGGBB)
      const hexM = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (hexM) {
         let h = hexM[1];
         if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
         const r = parseInt(h.slice(0, 2), 16);
         const g = parseInt(h.slice(2, 4), 16);
         const b = parseInt(h.slice(4, 6), 16);
         const rgb = 'rgb(' + r + ', ' + g + ', ' + b + ')';
         return { label: '#' + h.toUpperCase(), value: rgb, copy: rgb, swatch: '#' + h };
      }

      // 2. Unix Timestamp (10-digit seconds or 13-digit ms)
      if (/^\d{10}$/.test(s) || /^\d{13}$/.test(s)) {
         const num = Number(s);
         const ms = s.length === 10 ? num * 1000 : num;
         if (ms >= 946684800000 && ms <= 2524608000000) {
            const dt = new Date(ms);
            if (!isNaN(dt.getTime())) {
               const pad = (x) => String(x).padStart(2, '0');
               const out =
                  dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) +
                  ' ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes()) + ':' + pad(dt.getSeconds());
               return { label: 'Unix', value: out, copy: out };
            }
         }
      }

      // 3. Temperature (°F <-> °C)
      const tempM = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:°\s*|deg\s*)?(f|fahrenheit|c|celsius|℉|℃)$/i);
      if (tempM) {
         const v = parseFloat(tempM[1]);
         const u = tempM[2].toLowerCase();
         if (isFinite(v)) {
            if (u === 'f' || u === 'fahrenheit' || u === '℉') {
               const c = ((v - 32) * 5) / 9;
               const out = fmt(c, 1) + ' °C';
               return { label: fmt(v, 1) + ' °F', value: out, copy: out };
            }
            const f = (v * 9) / 5 + 32;
            const out = fmt(f, 1) + ' °F';
            return { label: fmt(v, 1) + ' °C', value: out, copy: out };
         }
      }

      // 4. Length / Weight / Data units
      const unitM = s.match(/^(\d+(?:,\d{3})*(?:\.\d+)?)\s*(in|inch|inches|ft|foot|feet|mi|mile|miles|cm|m|km|lb|lbs|pound|pounds|oz|ounce|ounces|kg|gb|mb|tb|kb)$/i);
      if (unitM) {
         const v = parseFloat(unitM[1].replace(/,/g, ''));
         const u = unitM[2].toLowerCase();
         if (isFinite(v) && v >= 0) {
            const map = {
               in: [v * 2.54, 2, ' cm'], inch: [v * 2.54, 2, ' cm'], inches: [v * 2.54, 2, ' cm'],
               ft: [v * 0.3048, 2, ' m'], foot: [v * 0.3048, 2, ' m'], feet: [v * 0.3048, 2, ' m'],
               mi: [v * 1.60934, 2, ' km'], mile: [v * 1.60934, 2, ' km'], miles: [v * 1.60934, 2, ' km'],
               cm: [v / 2.54, 2, ' in'], km: [v / 1.60934, 2, ' mi'], m: [v / 0.3048, 2, ' ft'],
               lb: [v * 0.453592, 2, ' kg'], lbs: [v * 0.453592, 2, ' kg'], pound: [v * 0.453592, 2, ' kg'], pounds: [v * 0.453592, 2, ' kg'],
               oz: [v * 28.3495, 1, ' g'], ounce: [v * 28.3495, 1, ' g'], ounces: [v * 28.3495, 1, ' g'],
               kg: [v / 0.453592, 2, ' lb'],
               tb: [v * 1024, 0, ' GB'], gb: [v * 1024, 0, ' MB'],
               mb: v >= 1024 ? [v / 1024, 2, ' GB'] : [v * 1024, 0, ' KB'],
               kb: [v / 1024, 2, ' MB'],
            };
            const hit = map[u];
            if (hit) {
               const out = fmt(hit[0], hit[1]) + hit[2];
               return { label: s, value: out, copy: out };
            }
         }
      }
      return null;
   }

   function hideSelectionContextMenu() {
      if (selCtxEl) selCtxEl.style.display = 'none';
   }

   function hideSelectionBubble() {
      if (selPopEl) selPopEl.style.display = 'none';
      if (selResEl) {
         selResEl.style.display = 'none';
         selResEl.textContent = '';
      }
      if (selTrBarEl) selTrBarEl.style.display = 'none';
      if (selEngRowEl) selEngRowEl.style.display = 'none';
      if (selConvEl) {
         selConvEl.style.display = 'none';
         selConvEl.textContent = '';
      }
      selTrReqId = 0;
   }

   function triggerSelectionTranslateNow(forcedLang) {
      if (!selTextCache || !selResEl) return;
      const pref = forcedLang || (selTrLangSel ? selTrLangSel.value : getSavedSelTrLang());
      const targetLang = resolveSelTargetLang(selTextCache, pref);
      const rid = trReqSeq++;
      selTrReqId = rid;
      if (selTrBarEl) selTrBarEl.style.display = 'flex';
      selResEl.textContent = isZh() ? '翻译中…' : 'Translating...';
      selResEl.style.display = 'block';
      sendIpc({
         type: 'TRANSLATE_BATCH',
         req_id: rid,
         target_lang: targetLang,
         items: [{ id: 1, text: selTextCache }],
      });
      clampSelectionBubbleInViewport();
   }

   function ensureSelectionBubble() {
      const sr = ensureShadowHost();
      if (!sr || !shellEl) return null;
      if (selPopEl && selPopEl.isConnected) return selPopEl;
      const box = document.createElement('div');
      box.id = '__fynexo_sel_pop__';
      box.style.cssText =
         'position:fixed;z-index:2147483645;display:none;flex-direction:column;gap:6px;max-width:min(380px,calc(100vw - 24px));padding:6px;border-radius:11px;background:var(--fnx-panel);border:1px solid var(--fnx-border-hover);box-shadow:0 12px 30px rgba(0,0,0,0.44);color:var(--fnx-fg);font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;';

      // Offline conversion strip (Companion C)
      const conv = document.createElement('div');
      conv.style.cssText =
         'display:none;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;border-radius:7px;background:var(--fnx-accent-bg);border:1px solid var(--fnx-border);font-size:12px;color:var(--fnx-fg);';

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;';
      const btnCss =
         'height:26px;padding:0 9px;border-radius:7px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;';
      const bTr = document.createElement('button');
      bTr.type = 'button';
      bTr.style.cssText = btnCss;

      const srGroup = document.createElement('div');
      srGroup.style.cssText = 'display:inline-flex;align-items:center;gap:0;';
      const bSr = document.createElement('button');
      bSr.type = 'button';
      bSr.style.cssText = btnCss + 'border-top-right-radius:0;border-bottom-right-radius:0;border-right:none;';
      const bSrPick = document.createElement('button');
      bSrPick.type = 'button';
      bSrPick.textContent = '▾';
      bSrPick.style.cssText =
         'height:26px;padding:0 6px;border-radius:0 7px 7px 0;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-secondary);font-size:11px;cursor:pointer;';
      srGroup.append(bSr, bSrPick);

      const bOpen = document.createElement('button');
      bOpen.type = 'button';
      bOpen.style.cssText = btnCss + 'display:none;color:var(--fnx-accent);';

      const bCp = document.createElement('button');
      bCp.type = 'button';
      bCp.style.cssText = btnCss;

      // Inline engine picker row
      const engRow = document.createElement('div');
      engRow.style.cssText =
         'display:none;flex-wrap:wrap;gap:4px;padding:4px 2px 2px;border-top:1px solid var(--fnx-border);';

      // Translate target language bar
      const trBar = document.createElement('div');
      trBar.style.cssText =
         'display:none;align-items:center;justify-content:space-between;gap:8px;padding-top:2px;font-size:11px;color:var(--fnx-secondary);';
      const trBarLbl = document.createElement('span');
      const trSel = document.createElement('select');
      trSel.style.cssText =
         'height:22px;padding:0 6px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:11px;cursor:pointer;outline:none;';
      SEL_TR_LANGS.forEach((l) => {
         const opt = document.createElement('option');
         opt.value = l.id;
         opt.textContent = l.zh;
         trSel.appendChild(opt);
      });
      trSel.value = getSavedSelTrLang();
      trSel.onchange = (e) => {
         e.stopPropagation();
         config.selection_translate_lang = trSel.value;
         rawBaseConfig.selection_translate_lang = trSel.value;
         sendIpc({ type: 'SET_SELECTION_TRANSLATE_LANG', lang: trSel.value });
         triggerSelectionTranslateNow(trSel.value);
      };
      trBar.append(trBarLbl, trSel);

      const res = document.createElement('div');
      res.style.cssText =
         'display:none;padding:7px 9px;border-radius:7px;background:var(--fnx-surface);border:1px solid var(--fnx-border);font-size:12.5px;line-height:1.5;color:var(--fnx-fg);max-height:190px;overflow-y:auto;word-break:break-word;user-select:text;';

      [bTr, bSr, bSrPick, bOpen, bCp].forEach((b) => {
         b.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
      });

      bTr.onclick = (e) => {
         e.stopPropagation();
         if (engRow) engRow.style.display = 'none';
         triggerSelectionTranslateNow();
      };
      bSr.onclick = (e) => {
         e.stopPropagation();
         if (!selTextCache) return;
         const eng = getActiveSearchEngineObj();
         const url = fillSearchTemplate(eng.url, selTextCache);
         sendIpc({ type: 'NEW_TAB', url });
         hideSelectionBubble();
      };
      bSrPick.onclick = (e) => {
         e.stopPropagation();
         if (engRow.style.display === 'flex') {
            engRow.style.display = 'none';
            return;
         }
         engRow.textContent = '';
         const list = getQuickSearchEngineList();
         for (let i = 0; i < list.length; i++) {
            const eng = list[i];
            const eb = document.createElement('button');
            eb.type = 'button';
            eb.textContent = eng.name;
            eb.style.cssText =
               'height:22px;padding:0 8px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:11px;cursor:pointer;';
            eb.onmousedown = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
            eb.onclick = (ev) => {
               ev.stopPropagation();
               if (!selTextCache) return;
               sendIpc({ type: 'NEW_TAB', url: fillSearchTemplate(eng.url, selTextCache) });
               hideSelectionBubble();
            };
            engRow.appendChild(eb);
         }
         engRow.style.display = 'flex';
         clampSelectionBubbleInViewport();
      };
      bOpen.onclick = (e) => {
         e.stopPropagation();
         if (!selUrlCache) return;
         sendIpc({ type: 'NEW_TAB', url: selUrlCache });
         hideSelectionBubble();
      };
      bCp.onclick = (e) => {
         e.stopPropagation();
         if (!selTextCache) return;
         copyTextToClipboard(selTextCache, isZh() ? '已复制选中文本' : 'Selection copied');
         hideSelectionBubble();
      };

      row.append(bTr, srGroup, bOpen, bCp);
      box.append(conv, row, engRow, trBar, res);
      shellEl.appendChild(box);
      box._bTr = bTr;
      box._bSr = bSr;
      box._bSrPick = bSrPick;
      box._bOpen = bOpen;
      box._bCp = bCp;
      box._trBarLbl = trBarLbl;
      selPopEl = box;
      selResEl = res;
      selConvEl = conv;
      selEngRowEl = engRow;
      selTrBarEl = trBar;
      selTrLangSel = trSel;
      return box;
   }

   function openSelectionBubbleFor(txt, anchorLeft, anchorTop, anchorBottom, autoTranslate) {
      const box = ensureSelectionBubble();
      if (!box) return;
      selTextCache = txt;
      selUrlCache = detectNavigableUrlFromSelection(txt);
      const zh = isZh();
      box._bTr.textContent = zh ? '翻译' : 'Translate';
      box._bSr.textContent = zh ? '搜索' : 'Search';
      box._bSrPick.title = zh ? '切换搜索引擎' : 'Choose search engine';
      box._bOpen.textContent = zh ? '打开链接' : 'Open link';
      box._bOpen.style.display = selUrlCache ? 'inline-flex' : 'none';
      box._bCp.textContent = zh ? '复制' : 'Copy';
      if (!box._customSelWrap) {
         const cw = document.createElement('div');
         cw.style.cssText = 'display:none;align-items:center;gap:4px;flex-wrap:wrap;padding-top:4px;border-top:1px solid var(--fnx-border);';
         box.appendChild(cw);
         box._customSelWrap = cw;
      }
      const cWrap = box._customSelWrap;
      cWrap.textContent = '';
      const customActs = Array.isArray(config.selection_actions) ? config.selection_actions : [];
      let addedCustom = 0;
      for (let i = 0; i < customActs.length && i < 8; i++) {
         const a = customActs[i];
         const tpl = a && a.url_template ? String(a.url_template).trim() : '';
         if (!a || !a.label || !/^https?:\/\//i.test(tpl)) continue;
         const cb = document.createElement('button');
         cb.type = 'button';
         cb.textContent = String(a.label).slice(0, 20);
         cb.style.cssText = 'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-surface);color:var(--fnx-fg);font-size:11.5px;cursor:pointer;';
         cb.onmousedown = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
         cb.onclick = (ev) => {
            ev.stopPropagation();
            const q = encodeURIComponent(selTextCache || '');
            sendIpc({ type: 'NEW_TAB', url: tpl.includes('{selection}') ? tpl.split('{selection}').join(q) : (tpl + q) });
            hideSelectionBubble();
         };
         cWrap.appendChild(cb);
         addedCustom += 1;
      }
      cWrap.style.display = addedCustom > 0 ? 'flex' : 'none';
      box._trBarLbl.textContent = zh ? '目标语言' : 'Target';
      if (selTrLangSel) {
         const opts = selTrLangSel.options;
         for (let i = 0; i < opts.length && i < SEL_TR_LANGS.length; i++) {
            opts[i].textContent = zh ? SEL_TR_LANGS[i].zh : SEL_TR_LANGS[i].en;
         }
         selTrLangSel.value = getSavedSelTrLang();
      }
      if (selEngRowEl) selEngRowEl.style.display = 'none';
      if (selTrBarEl) selTrBarEl.style.display = 'none';
      if (selResEl) {
         selResEl.style.display = 'none';
         selResEl.textContent = '';
      }
      if (selConvEl) {
         const conv = evaluateSelectionConversion(txt);
         selConvEl.textContent = '';
         if (conv) {
            const leftWrap = document.createElement('span');
            leftWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;min-width:0;';
            if (conv.swatch) {
               const sw = document.createElement('span');
               sw.style.cssText =
                  'width:12px;height:12px;border-radius:3px;border:1px solid rgba(255,255,255,0.35);flex-shrink:0;background:' +
                  conv.swatch + ';';
               leftWrap.appendChild(sw);
            }
            const lbl = document.createElement('span');
            lbl.style.cssText = 'font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
            lbl.textContent = conv.label + ' → ' + conv.value;
            leftWrap.appendChild(lbl);
            const cpConv = document.createElement('button');
            cpConv.type = 'button';
            cpConv.textContent = zh ? '复制' : 'Copy';
            cpConv.style.cssText =
               'height:20px;padding:0 6px;border-radius:5px;border:1px solid var(--fnx-border);background:var(--fnx-panel);color:var(--fnx-secondary);font-size:10.5px;cursor:pointer;flex-shrink:0;';
            cpConv.onmousedown = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
            cpConv.onclick = (ev) => {
               ev.stopPropagation();
               copyTextToClipboard(conv.copy, zh ? '已复制换算结果' : 'Copied conversion');
               hideSelectionBubble();
            };
            selConvEl.append(leftWrap, cpConv);
            selConvEl.style.display = 'flex';
         } else {
            selConvEl.style.display = 'none';
         }
      }
      const vw = window.innerWidth || 1024;
      const left = Math.max(10, Math.min(vw - 260, Math.round(anchorLeft)));
      const top = anchorTop > 64 ? Math.round(anchorTop - 46) : Math.round((anchorBottom || anchorTop) + 10);
      box.style.left = left + 'px';
      box.style.top = Math.max(8, top) + 'px';
      box.style.display = 'flex';
      if (autoTranslate) {
         triggerSelectionTranslateNow();
      } else {
         clampSelectionBubbleInViewport();
      }
   }

   function showSelectionContextMenu(txt, x, y) {
      const sr = ensureShadowHost();
      if (!sr || !shellEl) return;
      if (!selCtxEl || !selCtxEl.isConnected) {
         selCtxEl = document.createElement('div');
         selCtxEl.id = '__fynexo_sel_ctx__';
         selCtxEl.style.cssText =
            'position:fixed;z-index:2147483646;display:none;flex-direction:column;gap:2px;min-width:210px;max-width:290px;padding:5px;border-radius:10px;background:var(--fnx-panel);border:1px solid var(--fnx-border-hover);box-shadow:0 14px 36px rgba(0,0,0,0.48);color:var(--fnx-fg);font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;';
         shellEl.appendChild(selCtxEl);
      }
      selCtxEl.textContent = '';
      const zh = isZh();
      const shortTxt = txt.length > 18 ? txt.slice(0, 18) + '…' : txt;
      const eng = getActiveSearchEngineObj();
      const navUrl = detectNavigableUrlFromSelection(txt);

      const addItem = (label, onClick) => {
         const btn = document.createElement('button');
         btn.type = 'button';
         btn.textContent = label;
         btn.style.cssText =
            'display:flex;align-items:center;width:100%;text-align:left;padding:7px 10px;border-radius:7px;border:none;background:transparent;color:var(--fnx-fg);font-size:12.5px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
         btn.onmouseenter = () => { btn.style.background = 'var(--fnx-hover)'; };
         btn.onmouseleave = () => { btn.style.background = 'transparent'; };
         btn.onmousedown = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
         btn.onclick = (ev) => {
            ev.stopPropagation();
            hideSelectionContextMenu();
            onClick();
         };
         selCtxEl.appendChild(btn);
      };

      const hiddenSet = new Set(Array.isArray(config.hidden_context_menu_items) ? config.hidden_context_menu_items : []);
      if (!hiddenSet.has('translate')) {
         addItem(
            zh ? `翻译“${shortTxt}”` : `Translate "${shortTxt}"`,
            () => openSelectionBubbleFor(txt, Math.max(12, x - 40), y + 48, y + 12, true),
         );
      }
      if (!hiddenSet.has('search')) {
         addItem(
            zh ? `使用 ${eng.name} 搜索“${shortTxt}”` : `Search ${eng.name} for "${shortTxt}"`,
            () => {
               sendIpc({ type: 'NEW_TAB', url: fillSearchTemplate(eng.url, txt) });
               hideSelectionBubble();
            },
         );
      }
      if (navUrl && !hiddenSet.has('open_link')) {
         addItem(
            zh ? `打开链接 ${shortTxt}` : `Open link ${shortTxt}`,
            () => {
               sendIpc({ type: 'NEW_TAB', url: navUrl });
               hideSelectionBubble();
            },
         );
      }
      if (!hiddenSet.has('copy')) {
         addItem(
            zh ? '复制选中文字' : 'Copy selection',
            () => copyTextToClipboard(txt, zh ? '已复制选中文本' : 'Selection copied'),
         );
      }
      const ctxCustomActs = Array.isArray(config.selection_actions) ? config.selection_actions : [];
      for (let i = 0; i < ctxCustomActs.length && i < 8; i++) {
         const act = ctxCustomActs[i];
         if (!act || !act.label || !act.url_template) continue;
         const tpl = String(act.url_template).trim();
         if (!/^https?:\/\//i.test(tpl)) continue;
         addItem(String(act.label), () => {
            const q = encodeURIComponent(txt);
            const dest = tpl.includes('{selection}') ? tpl.split('{selection}').join(q) : (tpl + q);
            sendIpc({ type: 'NEW_TAB', url: dest });
            hideSelectionBubble();
         });
      }

      if (!hiddenSet.has('block_element')) {
         const sep = document.createElement('div');
         sep.style.cssText = 'height:1px;background:var(--fnx-border);margin:3px 6px;';
         selCtxEl.appendChild(sep);

         addItem(
            zh ? '屏蔽页面元素' : 'Block page element',
            () => startVisualElementPicker(),
         );
      }

      const hint = document.createElement('div');
      hint.style.cssText = 'padding:4px 10px 2px;font-size:10.5px;color:var(--fnx-muted);';
      hint.textContent = zh ? '提示：Shift + 右键打开系统菜单' : 'Tip: Shift + Right-click for native menu';
      selCtxEl.appendChild(hint);

      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 720;
      selCtxEl.style.left = Math.max(8, Math.min(vw - 240, x)) + 'px';
      selCtxEl.style.top = Math.max(8, Math.min(vh - 220, y)) + 'px';
      selCtxEl.style.display = 'flex';
   }

   function inspectAndShowSelectionBubble(evtTarget) {
      if (config.selection_popup === false) return;
      if (evtTarget && evtTarget.closest && evtTarget.closest('#__fynexo_host__')) return;
      if (isEditableTarget(evtTarget || document.activeElement)) {
         hideSelectionBubble();
         return;
      }
      try {
         const sel = window.getSelection ? window.getSelection() : null;
         const txt = sel ? String(sel.toString() || '').trim() : '';
         if (!sel || sel.isCollapsed || !isSelectionTextEligible(txt)) {
            hideSelectionBubble();
            return;
         }
         const rect = sel.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : null;
         if (!rect || (rect.width === 0 && rect.height === 0)) {
            hideSelectionBubble();
            return;
         }
         openSelectionBubbleFor(txt, rect.left + rect.width / 2 - 96, rect.top, rect.bottom, false);
      } catch (_) {}
   }

   if (!isInternalAny()) {
      let selKeyTimer = null;
      document.addEventListener(
         'mouseup',
         (e) => {
            if (e && e.button === 2) return;
            if (config.selection_popup === false) return;
            if (e && e.target && e.target.closest && e.target.closest('#__fynexo_host__')) return;
            if (isEditableTarget(e && e.target)) {
               hideSelectionBubble();
               return;
            }
            setTimeout(() => inspectAndShowSelectionBubble(e && e.target), 25);
         },
         true,
      );
      document.addEventListener(
         'dblclick',
         (e) => {
            if (config.selection_popup === false) return;
            if (e && e.target && e.target.closest && e.target.closest('#__fynexo_host__')) return;
            if (isEditableTarget(e && e.target)) return;
            setTimeout(() => inspectAndShowSelectionBubble(e && e.target), 30);
         },
         true,
      );
      document.addEventListener(
         'keyup',
         (e) => {
            if (config.selection_popup === false) return;
            if (!e || !e.shiftKey) return;
            if (!/^(Arrow|Home|End|Page)/.test(String(e.key || ''))) return;
            if (isEditableTarget(e.target)) return;
            if (selKeyTimer) clearTimeout(selKeyTimer);
            selKeyTimer = setTimeout(() => {
               selKeyTimer = null;
               inspectAndShowSelectionBubble(e.target);
            }, 120);
         },
         true,
      );
      function isPointNearSelection(sel, cx, cy) {
         try {
            if (!sel || sel.rangeCount === 0) return false;
            const range = sel.getRangeAt(0);
            const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : null;
            const pad = 14;
            if (rects && rects.length > 0) {
               for (let i = 0; i < rects.length; i++) {
                  const r = rects[i];
                  if (r.width === 0 && r.height === 0) continue;
                  if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) {
                     return true;
                  }
               }
               return false;
            }
            const br = range.getBoundingClientRect();
            return br && cx >= br.left - pad && cx <= br.right + pad && cy >= br.top - pad && cy <= br.bottom + pad;
         } catch (_) {
            return false;
         }
      }
      document.addEventListener(
         'contextmenu',
         (e) => {
            if (!e || e.shiftKey) return;
            if (!isMobilePlatform()) return;
            if (e.target && e.target.closest && e.target.closest('#__fynexo_host__')) return;
            if (isEditableTarget(e.target)) return;
            try {
               const sel = window.getSelection ? window.getSelection() : null;
               const txt = sel ? String(sel.toString() || '').trim() : '';
               if (!sel || sel.isCollapsed || !isSelectionTextEligible(txt)) {
                  hideSelectionContextMenu();
                  return;
               }
               if (!isPointNearSelection(sel, e.clientX || 0, e.clientY || 0)) {
                  hideSelectionContextMenu();
                  return;
               }
               e.preventDefault();
               e.stopPropagation();
               hideSelectionBubble();
               showSelectionContextMenu(txt, e.clientX || 40, e.clientY || 40);
            } catch (_) {}
         },
         true,
      );
      document.addEventListener(
         'mousedown',
         (e) => {
            const path = e && typeof e.composedPath === 'function' ? e.composedPath() : [];
            if (selCtxEl && selCtxEl.style.display !== 'none' && !path.includes(selCtxEl)) {
               hideSelectionContextMenu();
            }
            if (!selPopEl || selPopEl.style.display === 'none') return;
            if (path.includes(selPopEl)) return;
            hideSelectionBubble();
         },
         true,
      );
      window.addEventListener('scroll', () => {
         hideSelectionBubble();
         hideSelectionContextMenu();
      }, { passive: true });
   }

   // Lightweight Article-to-Markdown Exporter (.md)
   function nodeToMarkdown(node) {
      if (!node) return '';
      if (node.nodeType === 3) return String(node.nodeValue || '').replace(/\s+/g, ' ');
      if (node.nodeType !== 1) return '';
      const tag = String(node.tagName || '').toUpperCase();
      if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|IFRAME|NAV|FOOTER|ASIDE|FORM|BUTTON|INPUT|SELECT)$/.test(tag)) return '';
      if (node.id === '__fynexo_host__') return '';
      const inner = () => Array.from(node.childNodes || []).map(nodeToMarkdown).join('');
      if (/^H[1-6]$/.test(tag)) {
         const t = inner().trim();
         return t ? '\n\n' + '#'.repeat(Number(tag[1])) + ' ' + t + '\n\n' : '';
      }
      if (tag === 'P') {
         const t = inner().trim();
         return t ? '\n\n' + t + '\n\n' : '';
      }
      if (tag === 'BR') return '  \n';
      if (tag === 'HR') return '\n\n---\n\n';
      if (tag === 'STRONG' || tag === 'B') {
         const t = inner().trim();
         return t ? '**' + t + '**' : '';
      }
      if (tag === 'EM' || tag === 'I') {
         const t = inner().trim();
         return t ? '*' + t + '*' : '';
      }
      if (tag === 'CODE') {
         if (node.parentElement && node.parentElement.tagName === 'PRE') return node.textContent || '';
         const t = String(node.textContent || '').trim();
         return t ? '`' + t.replace(/`/g, '\\`') + '`' : '';
      }
      if (tag === 'PRE') {
         const codeEl = node.querySelector('code');
         const cls = String((codeEl && codeEl.className) || '');
         const langMatch = cls.match(/language-([a-z0-9_+-]+)/i);
         const lang = langMatch ? langMatch[1] : '';
         const raw = String((codeEl || node).textContent || '').replace(/\n+$/, '');
         return raw ? '\n\n```' + lang + '\n' + raw + '\n```\n\n' : '';
      }
      if (tag === 'BLOCKQUOTE') {
         const t = inner().trim();
         return t ? '\n\n' + t.split('\n').map((l) => '> ' + l).join('\n') + '\n\n' : '';
      }
      if (tag === 'A') {
         const href = String(node.href || node.getAttribute('href') || '').trim();
         const t = inner().trim();
         if (!t) return '';
         if (/^https?:\/\//i.test(href)) return '[' + t + '](' + href + ')';
         return t;
      }
      if (tag === 'IMG') {
         const src = String(node.currentSrc || node.getAttribute('src') || '').trim();
         const alt = String(node.getAttribute('alt') || '').trim();
         return /^https?:\/\//i.test(src) ? '![' + alt + '](' + src + ')' : '';
      }
      if (tag === 'UL' || tag === 'OL') {
         const items = Array.from(node.children || []).filter((c) => c.tagName === 'LI');
         if (!items.length) return '';
         return (
            '\n\n' +
            items
               .map((li, idx) => (tag === 'OL' ? idx + 1 + '. ' : '- ') + nodeToMarkdown(li).trim().replace(/\n+/g, ' '))
               .join('\n') +
            '\n\n'
         );
      }
      if (tag === 'LI') return inner();
      if (tag === 'TABLE') {
         const rows = Array.from(node.querySelectorAll('tr')).slice(0, 60);
         if (!rows.length) return '';
         const lines = rows.map((tr) =>
            '| ' +
            Array.from(tr.children || [])
               .map((c) => String(c.textContent || '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim())
               .join(' | ') +
            ' |',
         );
         if (lines.length >= 1) {
            const cols = Math.max(1, (rows[0].children || []).length);
            lines.splice(1, 0, '| ' + Array(cols).fill('---').join(' | ') + ' |');
         }
         return '\n\n' + lines.join('\n') + '\n\n';
      }
      return inner();
   }

   function exportCurrentPageAsMarkdown() {
      if (isInternalAny()) return;
      const root = document.querySelector('article, main, [role="main"]') || document.body;
      const title = String((document.querySelector('h1') && document.querySelector('h1').textContent) || document.title || 'Article').trim();
      const url = canonicalCurrentUrl();
      const bodyMd = nodeToMarkdown(root)
         .replace(/\n{3,}/g, '\n\n')
         .trim();
      if (!bodyMd) {
         showHudToast(isZh() ? '当前页面无可导出的文章正文' : 'No article content found');
         return;
      }
      const header = '# ' + title + '\n\n> Source: ' + url + '\n\n';
      sendIpc({
         type: 'SAVE_MARKDOWN_FILE',
         title,
         url,
         markdown: header + bodyMd + '\n',
      });
   }

   function clampSelectionBubbleInViewport() {
      if (!selPopEl || selPopEl.style.display === 'none') return;
      requestAnimationFrame(() => {
         try {
            const r = selPopEl.getBoundingClientRect();
            const vw = window.innerWidth || 1024;
            const vh = window.innerHeight || 720;
            if (r.right > vw - 10) {
               selPopEl.style.left = Math.max(8, vw - r.width - 10) + 'px';
            }
            if (r.bottom > vh - 10) {
               selPopEl.style.top = Math.max(8, vh - r.height - 10) + 'px';
            }
         } catch (_) {}
      });
   }

   function renderSelectionTranslationResult(text, isErr) {
      if (!selResEl) return;
      selResEl.textContent = '';
      const txtEl = document.createElement('div');
      txtEl.textContent = text;
      selResEl.appendChild(txtEl);
      if (!isErr && text) {
         const actRow = document.createElement('div');
         actRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:6px;';
         const cpBtn = document.createElement('button');
         cpBtn.type = 'button';
         cpBtn.style.cssText =
            'height:22px;padding:0 8px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-panel);color:var(--fnx-secondary);font-size:11px;cursor:pointer;';
         cpBtn.textContent = isZh() ? '复制译文' : 'Copy translation';
         cpBtn.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
         cpBtn.onclick = (e) => {
            e.stopPropagation();
            copyTextToClipboard(text, isZh() ? '已复制译文' : 'Translation copied');
            hideSelectionBubble();
         };
         const srTrBtn = document.createElement('button');
         srTrBtn.type = 'button';
         srTrBtn.style.cssText =
            'height:22px;padding:0 8px;border-radius:6px;border:1px solid var(--fnx-border);background:var(--fnx-panel);color:var(--fnx-secondary);font-size:11px;cursor:pointer;';
         srTrBtn.textContent = isZh() ? '搜索译文' : 'Search translation';
         srTrBtn.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
         srTrBtn.onclick = (e) => {
            e.stopPropagation();
            const eng = getActiveSearchEngineObj();
            sendIpc({ type: 'NEW_TAB', url: fillSearchTemplate(eng.url, text) });
            hideSelectionBubble();
         };
         actRow.append(cpBtn, srTrBtn);
         selResEl.appendChild(actRow);
      }
      clampSelectionBubbleInViewport();
   }

   function handleTranslateResult(payload) {
      if (!payload) return;
      if (selTrReqId && Number(payload.req_id) === selTrReqId) {
         selTrReqId = 0;
         if (!selResEl) return;
         if (payload.error) {
            renderSelectionTranslationResult((isZh() ? '翻译失败：' : 'Error: ') + String(payload.error), true);
            return;
         }
         const it = Array.isArray(payload.items) && payload.items[0];
         renderSelectionTranslationResult(
            (it && it.text) ? String(it.text) : (isZh() ? '无译文' : 'No translation'),
            !(it && it.text),
         );
         return;
      }
      if (!trActive || !trActiveReqIds.has(Number(payload.req_id))) return;
      trActiveReqIds.delete(Number(payload.req_id));
      trPendingBatches = Math.max(0, trPendingBatches - 1);
      if (payload.error) {
         if (trStatusEl) trStatusEl.textContent = isZh() ? '翻译失败' : 'Translate failed';
         showHudToast(String(payload.error));
         return;
      }
      const items = Array.isArray(payload.items) ? payload.items : [];
      for (let i = 0; i < items.length; i++) {
         const it = items[i];
         if (!it || !it.id || !it.text) continue;
         const el = document.querySelector('[data-fnx-tr-id="' + String(it.id) + '"]');
         if (!el) continue;
         const rec = trOriginals.get(el);
         if (!rec) continue;
         if (String(it.text).trim().toLowerCase() === rec.origText.trim().toLowerCase()) continue;
         rec.translated = String(it.text);
      }
      applyTranslatedMode();
      if (trStatusEl) {
         trStatusEl.textContent =
            trPendingBatches > 0
               ? (isZh() ? '翻译中…' : 'Translating...')
               : (isZh() ? '已翻译' : 'Translated');
      }
   }

   // Chrome-style Link Hover Status Bar (bottom-left URL preview, dodges cursor to bottom-right)
   let statusBarEl = null;
   let statusHideTimer = null;
   let activeHoverLink = null;
   function ensureStatusBar() {
      const sr = ensureShadowHost();
      if (!sr || !shellEl) return null;
      if (statusBarEl && statusBarEl.isConnected) return statusBarEl;
      const el = document.createElement('div');
      el.id = '__fynexo_status_bar__';
      el.style.cssText =
         'position:fixed;left:0;bottom:0;z-index:2147483642;display:none;max-width:min(480px,72vw);padding:3px 10px;border-top-right-radius:7px;border-top:1px solid var(--fnx-border);border-right:1px solid var(--fnx-border);background:var(--fnx-panel);color:var(--fnx-secondary);font-size:11.5px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;box-shadow:0 -2px 10px rgba(0,0,0,0.22);';
      shellEl.appendChild(el);
      statusBarEl = el;
      return el;
   }
   function showLinkStatus(href, clientX, clientY) {
      if (statusHideTimer) { clearTimeout(statusHideTimer); statusHideTimer = null; }
      const bar = ensureStatusBar();
      if (!bar) return;
      const dodgeRight = clientX < 500 && clientY > (window.innerHeight || 700) - 90;
      bar.style.left = dodgeRight ? 'auto' : '0';
      bar.style.right = dodgeRight ? '0' : 'auto';
      bar.style.borderTopRightRadius = dodgeRight ? '0' : '7px';
      bar.style.borderTopLeftRadius = dodgeRight ? '7px' : '0';
      bar.textContent = href.length > 180 ? href.slice(0, 177) + '...' : href;
      bar.style.display = 'block';
   }
   function hideLinkStatus() {
      activeHoverLink = null;
      if (!statusBarEl) return;
      if (statusHideTimer) clearTimeout(statusHideTimer);
      statusHideTimer = setTimeout(() => {
         statusHideTimer = null;
         if (statusBarEl) statusBarEl.style.display = 'none';
      }, 90);
   }
   if (!isInternalAny()) {
      document.addEventListener('mouseover', (e) => {
         const t = e && e.target && e.target.closest ? e.target.closest('a[href]') : null;
         if (!t || !t.href || t.closest('#__fynexo_host__')) {
            if (activeHoverLink) hideLinkStatus();
            return;
         }
         if (t === activeHoverLink) return;
         activeHoverLink = t;
         showLinkStatus(String(t.href), e.clientX || 0, e.clientY || 0);
      }, true);
      document.addEventListener('mouseout', (e) => {
         if (!activeHoverLink) return;
         const rel = e && e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('a[href]') : null;
         if (!rel) hideLinkStatus();
      }, true);
      window.addEventListener('blur', hideLinkStatus, { passive: true });
   }

   // Video Picture-in-Picture helper
   function toggleLocalPictureInPicture() {
      const zh = isZh();
      try {
         if (document.pictureInPictureElement) {
            document.exitPictureInPicture()
               .then(() => showHudToast(zh ? '已退出画中画' : 'Exited Picture-in-Picture'))
               .catch(() => {});
            return;
         }
         const videos = Array.from(document.querySelectorAll('video')).filter((v) => v && v.readyState > 0 && v.isConnected);
         const target =
            (isControllableMedia(currentMediaEl) && currentMediaEl.tagName === 'VIDEO' ? currentMediaEl : null) ||
            videos.find((v) => !v.paused && !v.ended) ||
            videos[0];
         if (!target || typeof target.requestPictureInPicture !== 'function') {
            showHudToast(zh ? '当前页面未检测到可画中画的视频' : 'No playable video found for Picture-in-Picture');
            return;
         }
         target.removeAttribute('disablepictureinpicture');
         target.disablePictureInPicture = false;
         target.requestPictureInPicture()
            .then(() => showHudToast(zh ? '已开启视频画中画' : 'Picture-in-Picture active'))
            .catch(() => showHudToast(zh ? '该视频暂不支持画中画' : 'Picture-in-Picture unavailable for this video'));
      } catch (_) {
         showHudToast(zh ? '该视频暂不支持画中画' : 'Picture-in-Picture unavailable');
      }
   }

   exposeBridge('__fynexo_on_translate_result__', handleTranslateResult);

   // Adblock Cosmetic CSS Injection (EasyList + Element Picker permanent rules)
   exposeBridge('__fynexo_apply_cosmetic_css__', function (cssText) {
      try {
         const existing = document.getElementById('__fynexo_cosmetic_style__');
         const clean = typeof cssText === 'string' ? cssText.trim() : '';
         if (!clean) {
            if (existing) existing.remove();
            return;
         }
         const st = existing || document.createElement('style');
         st.id = '__fynexo_cosmetic_style__';
         st.textContent = clean;
         (document.head || document.documentElement).appendChild(st);
      } catch (_) {}
   });

   // Password Vault: Form Autofill + Submit Capture
   function setNativeInputValue(input, val) {
      if (!input) return false;
      try {
         const protoObj =
            input.tagName === 'TEXTAREA'
               ? window.HTMLTextAreaElement && window.HTMLTextAreaElement.prototype
               : window.HTMLInputElement && window.HTMLInputElement.prototype;
         const proto = protoObj ? Object.getOwnPropertyDescriptor(protoObj, 'value') : null;
         if (proto && typeof proto.set === 'function') {
            proto.set.call(input, val);
         } else {
            input.value = val;
         }
         input.dispatchEvent(new Event('input', { bubbles: true }));
         input.dispatchEvent(new Event('change', { bubbles: true }));
         return true;
      } catch (_) {
         return false;
      }
   }

   function isVisibleInput(el) {
      if (!el || el.disabled || el.readOnly) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
   }

   function findLoginInputs(rootForm) {
      const scope = rootForm && rootForm.querySelectorAll ? rootForm : document;
      const pwCandidates = Array.from(scope.querySelectorAll('input[type="password"]')).filter(isVisibleInput);
      const pwInput = pwCandidates[0] || null;
      const formScope = (pwInput && pwInput.form) || scope;
      const allInputs = Array.from(formScope.querySelectorAll('input')).filter(isVisibleInput);
      let userInput = null;
      for (let i = 0; i < allInputs.length; i++) {
         const inp = allInputs[i];
         if (inp === pwInput) break;
         const t = String(inp.type || 'text').toLowerCase();
         if (t === 'email' || t === 'text' || t === 'tel' || t === 'username') {
            userInput = inp;
         }
      }
      if (!userInput) {
         userInput = allInputs.find((inp) => {
            const ac = String(inp.autocomplete || '').toLowerCase();
            const nm = String(inp.name || inp.id || '').toLowerCase();
            return ac.includes('username') || ac.includes('email') || nm.includes('user') || nm.includes('email') || nm.includes('login');
         }) || null;
      }
      return { userInput, pwInput };
   }

   function fillVaultCredentials(username, password) {
      const { userInput, pwInput } = findLoginInputs(document);
      if (userInput && username) setNativeInputValue(userInput, username);
      if (pwInput && password) setNativeInputValue(pwInput, password);
      if (userInput || pwInput) {
         showHudToast(isZh() ? '已填充已保存的登录信息' : 'Filled saved login credentials');
      } else {
         showHudToast(isZh() ? '当前页面未找到可见的登录输入框' : 'No visible login fields found on this page');
      }
   }

   function classifyProfileField(el) {
      if (!el || el.disabled || el.readOnly) return '';
      const tag = String(el.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'textarea') return '';
      const t = String(el.type || 'text').toLowerCase();
      if (t === 'password' || t === 'hidden' || t === 'checkbox' || t === 'radio' || t === 'submit' || t === 'button' || t === 'file' || t === 'search') {
         return '';
      }
      const ac = String(el.getAttribute('autocomplete') || '').toLowerCase();
      const hint = (
         String(el.name || '') + ' ' +
         String(el.id || '') + ' ' +
         String(el.getAttribute('placeholder') || '') + ' ' +
         String(el.getAttribute('aria-label') || '')
      ).toLowerCase();

      if (t === 'email' || ac.includes('email') || /e-?mail|邮箱/.test(hint)) return 'email';
      if (
         !ac.includes('tel-country-code') &&
         !ac.includes('tel-extension') &&
         (t === 'tel' || ac === 'tel' || ac.includes('tel-national') || /\b(phone|mobile|tel)\b|手机|电话/.test(hint))
      ) return 'phone';
      if (ac.includes('postal-code') || /postal|zip.?code|\bzip\b|postcode|邮编/.test(hint)) return 'postal_code';
      if (ac.includes('address-level2') || /\bcity\b|town|城市/.test(hint)) return 'city';
      if (ac.includes('country') || /\bcountry\b|国家/.test(hint)) return 'country';
      if (
         ac.includes('street-address') ||
         ac.includes('address-line1') ||
         (!/\b(ip|mac|wallet|btc|eth|crypto|url|web|site|server|host|dns|proxy|btc|email)\b/.test(hint) &&
            /street|shipping.?addr|billing.?addr|home.?addr|address|\baddr\b|街道|详细地址|收货地址/.test(hint))
      ) return 'address';
      if (ac.includes('given-name') || /first.?name|given.?name/.test(hint)) return 'first_name';
      if (ac.includes('family-name') || /last.?name|family.?name|surname/.test(hint)) return 'last_name';
      if (ac === 'name' || ac.includes('full-name') || /full.?name|your.?name|recipient|姓名|收件人/.test(hint)) return 'full_name';
      return '';
   }

   function collectFormInputsDeep(root) {
      const out = [];
      const stack = [root];
      while (stack.length) {
         const cur = stack.pop();
         if (!cur || typeof cur.querySelectorAll !== 'function') continue;
         const list = cur.querySelectorAll('input, textarea');
         for (let i = 0; i < list.length; i++) out.push(list[i]);
         const all = cur.querySelectorAll('*');
         for (let i = 0; i < all.length; i++) {
            if (all[i].shadowRoot) stack.push(all[i].shadowRoot);
         }
      }
      return out;
   }

   function isTrulyVisibleField(el) {
      if (!el || el.disabled || el.readOnly || !el.isConnected) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 12 || r.height <= 10) return false;
      if (r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight) {
         return false;
      }
      try {
         const cs = window.getComputedStyle(el);
         if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) {
            return false;
         }
      } catch (_) {}
      return true;
   }

   function fillAutofillProfile(profile) {
      if (!profile || typeof profile !== 'object') return;
      let activeEl = document.activeElement;
      while (activeEl && activeEl.shadowRoot && activeEl.shadowRoot.activeElement) {
         activeEl = activeEl.shadowRoot.activeElement;
      }
      const scope = (activeEl && activeEl.closest && activeEl.closest('form')) || document;
      const fields = collectFormInputsDeep(scope).filter(isTrulyVisibleField);
      const fullName = String(profile.full_name || '').trim();
      const parts = fullName ? fullName.split(/\s+/) : [];
      const firstName = parts[0] || '';
      const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
      const valMap = {
         full_name: fullName,
         first_name: firstName,
         last_name: lastName,
         email: String(profile.email || '').trim(),
         phone: String(profile.phone || '').trim(),
         address: String(profile.address || '').trim(),
         city: String(profile.city || '').trim(),
         postal_code: String(profile.postal_code || '').trim(),
         country: String(profile.country || '').trim(),
      };
      let filled = 0;
      for (const el of fields) {
         const kind = classifyProfileField(el);
         if (!kind) continue;
         const v = valMap[kind];
         if (!v) continue;
         const existing = String(el.value || '').trim();
         if (existing && el !== activeEl) continue;
         if (setNativeInputValue(el, v)) filled++;
      }
      if (filled > 0) {
         showHudToast(isZh() ? '已自动填充 ' + filled + ' 项表单资料' : 'Autofilled ' + filled + ' form field(s)');
      } else {
         showHudToast(isZh() ? '当前表单未匹配到可填充字段' : 'No matching form fields found');
      }
   }

   let lastAutofillQueryUrl = '';
   let lastAutofillQueryAt = 0;
   function isSafeAutofillPage() {
      const proto = String(location.protocol || '').toLowerCase();
      if (proto === 'https:') return true;
      if (proto === 'http:') {
         const h = String(location.hostname || '').toLowerCase();
         return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
      }
      return false;
   }
   if (!isInternalAny()) {
      document.addEventListener('focusin', (e) => {
         if (config.incognito || config.general_autofill === false || !isSafeAutofillPage()) return;
         const now = Date.now();
         const curHref = String(location.href || '');
         if (lastAutofillQueryUrl === curHref && now - lastAutofillQueryAt < 15000) return;
         const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
         const target = path[0] || e.target;
         if (!classifyProfileField(target)) return;
         lastAutofillQueryUrl = curHref;
         lastAutofillQueryAt = now;
         sendIpc({ type: 'AUTOFILL_QUERY_PROFILES' });
      }, true);
   }

   let lastVaultCaptureSig = '';
   function tryCaptureVaultForm(rootForm) {
      if (isInternalAny() || !config.password_autosave || config.incognito) return;
      const { userInput, pwInput } = findLoginInputs(rootForm || document);
      if (!pwInput) return;
      const pw = String(pwInput.value || '');
      if (pw.length < 3) return;
      const user = userInput ? String(userInput.value || '').trim() : '';
      const sig = location.host + '|' + user + '|' + pw.length;
      if (sig === lastVaultCaptureSig) return;
      lastVaultCaptureSig = sig;
      setTimeout(() => { lastVaultCaptureSig = ''; }, 4000);
      sendIpc({
         type: 'VAULT_CAPTURE_SUBMIT',
         username: user,
         password: pw,
         title: String(document.title || location.hostname || '').slice(0, 120),
      });
   }

   if (!isInternalAny()) {
      document.addEventListener('submit', (e) => {
         tryCaptureVaultForm(e.target);
      }, true);
      document.addEventListener('click', (e) => {
         const btn = e.target && e.target.closest ? e.target.closest('button, input[type="submit"], [role="button"]') : null;
         if (!btn) return;
         const form = btn.form || (btn.closest && btn.closest('form'));
         if (form) {
            tryCaptureVaultForm(form);
         } else if (document.querySelector('input[type="password"]')) {
            const txt = String(btn.textContent || btn.value || '').toLowerCase();
            if (/log\s*in|sign\s*in|submit|continue|next|登录|登入|登陆|提交/.test(txt)) {
               tryCaptureVaultForm(document);
            }
         }
      }, true);
   }

   function highlightInspectedTarget(el) {
      if (!el || !el.isConnected) return;
      try {
         window.$fnx = el;
      } catch (_) {}
      try {
         console.log('[Fynexo Inspect] ($fnx):', el);
      } catch (_) {}
      try {
         const sr = ensureShadowHost();
         if (!sr || !shellEl) return;
         const r = el.getBoundingClientRect();
         if (!r || (r.width <= 0 && r.height <= 0)) return;
         const box = document.createElement('div');
         box.style.cssText =
            `position:fixed;left:${Math.round(r.left)}px;top:${Math.round(r.top)}px;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px;border:2px solid var(--fnx-accent,#818cf8);background:rgba(129,140,248,0.14);border-radius:4px;z-index:2147483645;pointer-events:none;transition:opacity 0.25s ease;box-sizing:border-box;`;
         shellEl.appendChild(box);
         setTimeout(() => {
            box.style.opacity = '0';
            setTimeout(() => {
               try { box.remove(); } catch (_) {}
            }, 260);
         }, 850);
      } catch (_) {}
   }

   function resolveEffectiveScrimBg(scrimColor) {
      const base =
         typeof scrimColor === 'string' && /^rgba?\([0-9.,\s%]+\)$/i.test(scrimColor.trim())
            ? scrimColor.trim()
            : 'rgba(5, 6, 10, 0.54)';
      if (!forceDarkFilterActive) return base;
      // When Smart Force Dark applies `filter: invert(0.92) hue-rotate(180deg)` to <html>,
      // a dark scrim inside <html> gets inverted into milky white! Pre-inverting RGB here
      // cancels the root invert so the final composited backdrop is genuinely dark.
      const m = base.match(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)/i);
      if (!m) return 'rgba(250, 249, 245, 0.60)';
      const r = Math.max(0, Math.min(255, Math.round(255 - Number(m[1]))));
      const g = Math.max(0, Math.min(255, Math.round(255 - Number(m[2]))));
      const b = Math.max(0, Math.min(255, Math.round(255 - Number(m[3]))));
      const a = m[4] !== undefined ? Math.max(0.25, Math.min(0.85, Number(m[4]))) : 0.6;
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + a + ')';
   }

   function setModalScrim(active, scrimColor) {
      if (!active) {
         if (modalScrimEl && modalScrimEl.parentNode) {
            try { modalScrimEl.parentNode.removeChild(modalScrimEl); } catch (_) {}
         }
         modalScrimEl = null;
         return;
      }
      lastModalScrimRaw = scrimColor;
      const bg = resolveEffectiveScrimBg(scrimColor);
      if (!modalScrimEl || !modalScrimEl.isConnected) {
         const el = document.createElement('div');
         el.id = '__fynexo_modal_scrim__';
         el.style.cssText =
            'position:fixed;inset:0;z-index:2147483640;background:' +
            bg +
            ';backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);cursor:default;pointer-events:auto;';
         el.addEventListener(
            'mousedown',
            function (ev) {
               ev.preventDefault();
               ev.stopPropagation();
               setModalScrim(false);
               sendIpc({ type: 'HUD_ACTION', action: 'dismiss_overlays' });
            },
            true,
         );
         (document.documentElement || document.body).appendChild(el);
         modalScrimEl = el;
      } else {
         modalScrimEl.style.background = bg;
      }
   }

   let splitDropZoneEl = null;
   let splitDropZoneTimer = null;
   function setSplitDropZone(active, side, label, accent) {
      if (splitDropZoneTimer) {
         clearTimeout(splitDropZoneTimer);
         splitDropZoneTimer = null;
      }
      if (!active) {
         if (splitDropZoneEl && splitDropZoneEl.parentNode) {
            splitDropZoneEl.parentNode.removeChild(splitDropZoneEl);
         }
         splitDropZoneEl = null;
         return;
      }
      const dir =
         side === 'left' || side === 'right' || side === 'top' || side === 'bottom'
            ? side
            : 'right';
      const safeAccent =
         typeof accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(accent.trim())
            ? accent.trim()
            : '#5e6ad2';
      const fallbackText =
         dir === 'left'
            ? isZh()
               ? '松手以左分屏'
               : 'Drop to split left'
            : dir === 'top'
              ? isZh()
                 ? '松手以上分屏'
                 : 'Drop to split top'
              : dir === 'bottom'
                ? isZh()
                   ? '松手以下分屏'
                   : 'Drop to split bottom'
                : isZh()
                  ? '松手以右分屏'
                  : 'Drop to split right';
      const text =
         typeof label === 'string' && label.trim()
            ? label.trim()
            : fallbackText;
      if (!splitDropZoneEl || !splitDropZoneEl.isConnected) {
         const el = document.createElement('div');
         el.id = '__fynexo_split_drop_zone__';
         el.style.cssText =
            'position:fixed;z-index:2147483641;pointer-events:none;display:flex;align-items:center;justify-content:center;border-radius:14px;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);transition:left 100ms ease,right 100ms ease,top 100ms ease,bottom 100ms ease,opacity 100ms ease;box-sizing:border-box;';
         const pill = document.createElement('div');
         pill.dataset.fnxSplitPill = '1';
         pill.style.cssText =
            'display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border-radius:999px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:13px;font-weight:600;letter-spacing:0.01em;color:#ffffff;box-shadow:0 10px 28px rgba(0,0,0,0.34);';
         el.appendChild(pill);
         (document.documentElement || document.body).appendChild(el);
         splitDropZoneEl = el;
      }
      if (dir === 'left') {
         splitDropZoneEl.style.left = '10px';
         splitDropZoneEl.style.right = 'calc(50% + 4px)';
         splitDropZoneEl.style.top = '10px';
         splitDropZoneEl.style.bottom = '10px';
      } else if (dir === 'right') {
         splitDropZoneEl.style.left = 'calc(50% + 4px)';
         splitDropZoneEl.style.right = '10px';
         splitDropZoneEl.style.top = '10px';
         splitDropZoneEl.style.bottom = '10px';
      } else if (dir === 'top') {
         splitDropZoneEl.style.left = '10px';
         splitDropZoneEl.style.right = '10px';
         splitDropZoneEl.style.top = '10px';
         splitDropZoneEl.style.bottom = 'calc(50% + 4px)';
      } else {
         splitDropZoneEl.style.left = '10px';
         splitDropZoneEl.style.right = '10px';
         splitDropZoneEl.style.top = 'calc(50% + 4px)';
         splitDropZoneEl.style.bottom = '10px';
      }
      splitDropZoneEl.style.background =
         'color-mix(in srgb, ' + safeAccent + ' 18%, rgba(13, 14, 18, 0.22))';
      splitDropZoneEl.style.border =
         '2px solid color-mix(in srgb, ' + safeAccent + ' 88%, #ffffff 12%)';
      splitDropZoneEl.style.boxShadow =
         '0 14px 40px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.18)';
      const pill = splitDropZoneEl.firstChild;
      if (pill) {
         pill.style.background = safeAccent;
         pill.textContent = text;
      }
      splitDropZoneTimer = setTimeout(function () {
         setSplitDropZone(false);
      }, 12000);
   }

   exposeBridge('__fynexo_content_action__', function (action, payload) {
      const data = payload || {};
      switch (action) {
         case 'set_modal_scrim':
            setModalScrim(!!data.active, data.scrim);
            break;
         case 'set_split_drop_zone':
            setSplitDropZone(!!data.active, data.side, data.label, data.accent);
            break;
         case 'vault_fill':
            fillVaultCredentials(String(data.username || ''), String(data.password || ''));
            break;
         case 'autofill_profile':
            fillAutofillProfile(data);
            break;
         case 'translate_page':
         case 'toggle_translate':
            if (trActive && !data.force) restoreTranslatedPage(false);
            else startInPlaceTranslate(data.target_lang || (isZh() ? 'zh-CN' : 'en'));
            break;
         case 'toggle_pip':
            toggleLocalPictureInPicture();
            break;
         case 'open_find':
            openFindBar();
            break;
         case 'hud_find':
            runHudFind(
               data && data.query,
               data && data.step,
               data && data.case_sensitive,
               data && data.close,
            );
            break;
         case 'find_step':
            if (findBarEl && findBarEl.style.display === 'flex') {
               updateFindHighlight(data && data.step < 0 ? -1 : 1);
            } else {
               openFindBar();
            }
            break;
         case 'print_page':
            try { window.print(); } catch (_) {}
            break;
         case 'toggle_reader':
            toggleReaderMode();
            break;
         case 'toggle_dev_drawer':
            toggleDevDrawer(data && data.force !== undefined ? !!data.force : undefined);
            break;
         case 'toggle_dev_ruler':
            toggleDevRuler(data && data.force !== undefined ? !!data.force : undefined);
            break;
         case 'inspect_target':
            if (lastContextMenuTarget && lastContextMenuTarget.isConnected) {
               highlightInspectedTarget(lastContextMenuTarget);
            }
            break;
         case 'start_element_picker':
            startVisualElementPicker();
            break;
         case 'clear_site_storage':
            clearCurrentSiteStorageLocal();
            break;
         case 'hard_reload':
            performHardCacheBustReload();
            break;
         case 'media_play_pause':
            toggleLocalMediaPlayPause();
            reportContentPageMetaRef(true);
            break;
         case 'media_mute':
            mediaIsMuted = typeof data.muted === 'boolean' ? data.muted : !mediaIsMuted;
            applyMediaVolume(mediaGainValue);
            reportContentPageMetaRef(true);
            break;
         case 'media_volume':
            if (typeof data.muted === 'boolean') mediaIsMuted = data.muted;
            applyMediaVolume(data.gain !== undefined ? data.gain : mediaGainValue);
            reportContentPageMetaRef(true);
            break;
         case 'media_rate':
            applyMediaRate(data.rate !== undefined ? data.rate : 1.0);
            reportContentPageMetaRef(true);
            break;
         case 'video_capture_frame':
            captureActiveVideoFrame();
            break;
         case 'video_ab_loop':
            cycleActiveVideoAbLoop();
            break;
         case 'export_markdown':
            exportCurrentPageAsMarkdown();
            break;
         case 'save_offline_archive':
            saveOfflineHtmlSnapshot();
            break;
         case 'run_sf_command':
            if (Array.isArray(scriptForgeMenuCommands)) {
               const cmd = scriptForgeMenuCommands.find((c) => c && c.id === data.id);
               if (cmd && typeof cmd.onClick === 'function') {
                  try { cmd.onClick(); } catch (err) { console.warn('[ScriptForge Command Error]:', err); }
               }
            }
            break;
         case 'preview_site_boost': {
            const ruleId = String(data.ruleId || '');
            const cleanCss = String(data.css || '').replace(/</g, '').replace(/@import\b/gi, '').replace(/javascript\s*:/gi, '').replace(/expression\s*\(/gi, '').trim();
            const cleanDom = String(data.domain || '');
            if (!ruleId || !cleanDom) break;
            if (!cleanCss) {
               enabledRules = enabledRules.filter((r) => !r || r.id !== ruleId);
            } else {
               const existing = enabledRules.find((r) => r && r.id === ruleId);
               if (!existing) {
                  enabledRules.push({ id: ruleId, name: 'Site Boost (' + cleanDom + ')', domain: cleanDom, enabled: true, css: cleanCss, js: '' });
               } else {
                  existing.enabled = true;
                  existing.css = cleanCss;
               }
            }
            applySiteRules();
            break;
         }
      }
   });

   // =========================================================================
   // =========================================================================
   // Universal HTML5 Video Boost: Frame Capture (PNG) & A-B Loop Repeater
   // =========================================================================
   let videoAbState = { video: null, a: null, b: null, listener: null, badgeHost: null };

   function formatMediaClock(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
   }

   function findPrimaryVideoElement() {
      const vids = Array.from(document.querySelectorAll('video')).filter(
         (v) => v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0,
      );
      if (!vids.length) return null;
      const playing = vids.find((v) => !v.paused && !v.ended);
      if (playing) return playing;
      vids.sort((a, b) => {
         const ra = a.getBoundingClientRect();
         const rb = b.getBoundingClientRect();
         return rb.width * rb.height - ra.width * ra.height;
      });
      return vids[0];
   }

   function showInlineDevToast(msg) {
      try {
         const prev = document.getElementById('__fynexo_inline_toast__');
         if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
         const host = document.createElement('div');
         host.id = '__fynexo_inline_toast__';
         host.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;';
         const sh = host.attachShadow({ mode: 'open' });
         const pill = document.createElement('div');
         pill.style.cssText = 'background:rgba(15,17,23,0.94);color:#f4f4f8;border:1px solid rgba(129,140,248,0.45);border-radius:999px;padding:6px 14px;font:12px/1.35 system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.42);white-space:nowrap;';
         pill.textContent = msg;
         sh.appendChild(pill);
         (document.documentElement || document.body).appendChild(host);
         setTimeout(() => {
            if (host.parentNode) host.parentNode.removeChild(host);
         }, 2600);
      } catch (_) {}
   }

   function captureActiveVideoFrame() {
      const zh = isZh();
      const v = findPrimaryVideoElement();
      if (!v) {
         showInlineDevToast(zh ? '当前页面未找到正在加载的视频画面' : 'No active HTML5 video found on this page');
         return;
      }
      try {
         const canvas = document.createElement('canvas');
         canvas.width = v.videoWidth;
         canvas.height = v.videoHeight;
         const ctx = canvas.getContext('2d');
         if (!ctx) return;
         ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
         const dataUrl = canvas.toDataURL('image/png');
         const a = document.createElement('a');
         a.href = dataUrl;
         a.download = `fynexo-frame-${v.videoWidth}x${v.videoHeight}-${Math.floor(Date.now() / 1000)}.png`;
         document.body.appendChild(a);
         a.click();
         document.body.removeChild(a);
         showInlineDevToast(
            zh
               ? `已截取高清视频帧 (${v.videoWidth}×${v.videoHeight})`
               : `Captured video frame (${v.videoWidth}×${v.videoHeight})`,
         );
      } catch (_) {
         showInlineDevToast(
            zh
               ? '该视频受跨域/DRM 保护，无法直接读帧（可使用视口截图替代）'
               : 'Video is CORS/DRM-protected; use Viewport Screenshot instead',
         );
      }
   }

   function clearVideoAbLoop(silent) {
      if (videoAbState.video && videoAbState.listener) {
         try {
            videoAbState.video.removeEventListener('timeupdate', videoAbState.listener);
         } catch (_) {}
      }
      if (videoAbState.badgeHost && videoAbState.badgeHost.parentNode) {
         try {
            videoAbState.badgeHost.parentNode.removeChild(videoAbState.badgeHost);
         } catch (_) {}
      }
      videoAbState = { video: null, a: null, b: null, listener: null, badgeHost: null };
      if (!silent) {
         showInlineDevToast(isZh() ? '已关闭视频 A-B 区间循环' : 'Cleared Video A-B Loop');
      }
   }

   function renderVideoAbBadge(text) {
      if (videoAbState.badgeHost && videoAbState.badgeHost.parentNode) {
         videoAbState.badgeHost.parentNode.removeChild(videoAbState.badgeHost);
      }
      const host = document.createElement('div');
      host.id = '__fynexo_ab_badge__';
      host.style.cssText = 'position:fixed;top:14px;right:14px;z-index:2147483646;';
      const sh = host.attachShadow({ mode: 'open' });
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:inline-flex;align-items:center;gap:8px;background:rgba(15,17,23,0.92);color:#e2e8f0;border:1px solid rgba(129,140,248,0.5);border-radius:999px;padding:5px 12px;font:11.5px/1.3 ui-monospace,Consolas,monospace;box-shadow:0 6px 20px rgba(0,0,0,0.4);';
      const lbl = document.createElement('span');
      lbl.textContent = text;
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '×';
      closeBtn.style.cssText = 'background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;line-height:1;padding:0 2px;';
      closeBtn.addEventListener('click', () => clearVideoAbLoop(false));
      wrap.append(lbl, closeBtn);
      sh.appendChild(wrap);
      (document.documentElement || document.body).appendChild(host);
      videoAbState.badgeHost = host;
   }

   function cycleActiveVideoAbLoop() {
      const zh = isZh();
      const v = findPrimaryVideoElement();
      if (!v) {
         clearVideoAbLoop(true);
         showInlineDevToast(zh ? '当前页面未找到 HTML5 视频' : 'No active HTML5 video found');
         return;
      }
      if (videoAbState.video !== v || videoAbState.a === null) {
         clearVideoAbLoop(true);
         const aTime = Number(v.currentTime) || 0;
         videoAbState.video = v;
         videoAbState.a = aTime;
         const txt = zh
            ? `A-B 循环 · 起点 A = ${formatMediaClock(aTime)}（再点一次设终点 B）`
            : `A-B Loop · Point A = ${formatMediaClock(aTime)} (click again to set B)`;
         renderVideoAbBadge(txt);
         showInlineDevToast(txt);
      } else if (videoAbState.b === null) {
         let aTime = videoAbState.a;
         let bTime = Number(v.currentTime) || 0;
         if (bTime <= aTime + 0.3) {
            bTime = aTime + 5.0;
         }
         if (Number.isFinite(v.duration) && v.duration > 0.5) {
            bTime = Math.min(bTime, Math.max(aTime + 0.3, v.duration - 0.15));
         }
         videoAbState.b = bTime;
         const onTimeUpdate = () => {
            if (videoAbState.a !== null && videoAbState.b !== null && v.currentTime >= videoAbState.b) {
               try {
                  v.currentTime = videoAbState.a;
               } catch (_) {}
            }
         };
         videoAbState.listener = onTimeUpdate;
         v.addEventListener('timeupdate', onTimeUpdate);
         try {
            v.currentTime = aTime;
            if (v.paused) v.play().catch(() => {});
         } catch (_) {}
         const txt = `A-B Loop: ${formatMediaClock(aTime)} – ${formatMediaClock(bTime)}`;
         renderVideoAbBadge(txt);
         showInlineDevToast(zh ? `已开启 ${txt}` : `Started ${txt}`);
      } else {
         clearVideoAbLoop(false);
      }
   }

   // Developer Power Tools: Lightweight Element Ruler & Built-in JSON Viewer
   // =========================================================================
   let devRulerActive = false;
   let devRulerHost = null;
   let devRulerCleanups = [];

   function cssColorToHex(raw) {
      const m = String(raw || '').match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
      if (!m) return String(raw || '');
      const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (a === 0) return 'transparent';
      const hex = '#' + [m[1], m[2], m[3]].map((n) => Math.max(0, Math.min(255, parseInt(n, 10) || 0)).toString(16).padStart(2, '0')).join('');
      return a < 1 ? hex + ' (' + Math.round(a * 100) + '%)' : hex;
   }

   function formatElementSelector(el) {
      if (!el || el.nodeType !== 1) return '';
      let s = String(el.tagName || '').toLowerCase();
      if (el.id) s += '#' + el.id;
      const cls = typeof el.className === 'string'
         ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2)
         : [];
      if (cls.length) s += '.' + cls.join('.');
      return s;
   }

   function stopDevRuler() {
      devRulerActive = false;
      while (devRulerCleanups.length) {
         try { devRulerCleanups.pop()(); } catch (_) {}
      }
      if (devRulerHost && devRulerHost.parentNode) {
         try { devRulerHost.parentNode.removeChild(devRulerHost); } catch (_) {}
      }
      devRulerHost = null;
   }

   function toggleDevRuler(force) {
      const next = force !== undefined ? !!force : !devRulerActive;
      if (!next) {
         stopDevRuler();
         return;
      }
      if (devRulerActive) return;
      devRulerActive = true;

      const host = document.createElement('div');
      host.id = '__fynexo_dev_ruler__';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = [
         '.fnx-r-box{position:fixed;box-sizing:border-box;pointer-events:none;}',
         '.fnx-r-margin{background:rgba(245,158,11,0.22);border:1px dashed rgba(245,158,11,0.75);}',
         '.fnx-r-pad{background:rgba(16,185,129,0.22);}',
         '.fnx-r-content{background:rgba(99,102,241,0.26);border:1px solid rgba(99,102,241,0.9);}',
         '.fnx-r-gx{position:fixed;left:0;right:0;height:1px;border-top:1px dashed rgba(99,102,241,0.55);pointer-events:none;}',
         '.fnx-r-gy{position:fixed;top:0;bottom:0;width:1px;border-left:1px dashed rgba(99,102,241,0.55);pointer-events:none;}',
         '.fnx-r-card{position:fixed;max-width:340px;background:rgba(15,17,23,0.95);color:#f4f4f8;border:1px solid rgba(255,255,255,0.14);border-radius:10px;padding:9px 11px;font:11.5px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;box-shadow:0 12px 32px rgba(0,0,0,0.45);pointer-events:none;}',
         '.fnx-r-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:5px;}',
         '.fnx-r-sel{color:#818cf8;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
         '.fnx-r-dim{color:#34d399;font-weight:600;white-space:nowrap;}',
         '.fnx-r-row{display:flex;align-items:center;gap:6px;color:#cbd5e1;font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
         '.fnx-r-sw{display:inline-block;width:10px;height:10px;border-radius:3px;border:1px solid rgba(255,255,255,0.25);flex-shrink:0;}',
         '.fnx-r-banner{position:fixed;top:10px;left:50%;transform:translateX(-50%);background:rgba(15,17,23,0.92);color:#e2e8f0;border:1px solid rgba(129,140,248,0.45);border-radius:999px;padding:4px 12px;font:11.5px/1.3 system-ui,-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.35);pointer-events:none;}',
      ].join('');
      shadow.appendChild(styleEl);

      const marginBox = document.createElement('div');
      marginBox.className = 'fnx-r-box fnx-r-margin';
      const padBox = document.createElement('div');
      padBox.className = 'fnx-r-box fnx-r-pad';
      const contentBox = document.createElement('div');
      contentBox.className = 'fnx-r-box fnx-r-content';
      const gxTop = document.createElement('div');
      gxTop.className = 'fnx-r-gx';
      const gxBot = document.createElement('div');
      gxBot.className = 'fnx-r-gx';
      const gyLeft = document.createElement('div');
      gyLeft.className = 'fnx-r-gy';
      const gyRight = document.createElement('div');
      gyRight.className = 'fnx-r-gy';
      const card = document.createElement('div');
      card.className = 'fnx-r-card';
      card.style.display = 'none';
      const banner = document.createElement('div');
      banner.className = 'fnx-r-banner';
      banner.textContent = isZh()
         ? '元素标尺已开启 · 悬停查看尺寸与样式 · 点击复制 · 按 Esc 退出'
         : 'Element Ruler Active · Hover to inspect · Click to copy · Press Esc to exit';

      shadow.append(marginBox, padBox, contentBox, gxTop, gxBot, gyLeft, gyRight, card, banner);
      (document.documentElement || document.body).appendChild(host);
      devRulerHost = host;

      let lastSummary = '';
      let lastEl = null;

      const setRect = (el, l, t, w, h) => {
         el.style.left = Math.round(l) + 'px';
         el.style.top = Math.round(t) + 'px';
         el.style.width = Math.max(0, Math.round(w)) + 'px';
         el.style.height = Math.max(0, Math.round(h)) + 'px';
      };

      const updateTarget = (target) => {
         if (!target || target.nodeType !== 1 || target === host || target === document.documentElement) return;
         lastEl = target;
         const r = target.getBoundingClientRect();
         const cs = window.getComputedStyle(target);
         const mt = parseFloat(cs.marginTop) || 0;
         const mr = parseFloat(cs.marginRight) || 0;
         const mb = parseFloat(cs.marginBottom) || 0;
         const ml = parseFloat(cs.marginLeft) || 0;
         const pt = parseFloat(cs.paddingTop) || 0;
         const pr = parseFloat(cs.paddingRight) || 0;
         const pb = parseFloat(cs.paddingBottom) || 0;
         const pl = parseFloat(cs.paddingLeft) || 0;
         const bt = parseFloat(cs.borderTopWidth) || 0;
         const br = parseFloat(cs.borderRightWidth) || 0;
         const bb = parseFloat(cs.borderBottomWidth) || 0;
         const bl = parseFloat(cs.borderLeftWidth) || 0;

         setRect(marginBox, r.left - ml, r.top - mt, r.width + ml + mr, r.height + mt + mb);
         setRect(padBox, r.left + bl, r.top + bt, r.width - bl - br, r.height - bt - bb);
         setRect(contentBox, r.left + bl + pl, r.top + bt + pt, r.width - bl - br - pl - pr, r.height - bt - bb - pt - pb);

         gxTop.style.top = Math.round(r.top) + 'px';
         gxBot.style.top = Math.round(r.bottom) + 'px';
         gyLeft.style.left = Math.round(r.left) + 'px';
         gyRight.style.left = Math.round(r.right) + 'px';

         const sel = formatElementSelector(target);
         const dimStr = Math.round(r.width) + ' × ' + Math.round(r.height) + ' px';
         const fontFam = String(cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
         const fontStr = cs.fontSize + ' / ' + cs.lineHeight + ' · ' + cs.fontWeight + (fontFam ? ' · ' + fontFam : '');
         const fgHex = cssColorToHex(cs.color);
         const bgHex = cssColorToHex(cs.backgroundColor);
         const padStr = [pt, pr, pb, pl].every((v) => v === 0) ? '0' : `${Math.round(pt)} ${Math.round(pr)} ${Math.round(pb)} ${Math.round(pl)}`;
         const marStr = [mt, mr, mb, ml].every((v) => v === 0) ? '0' : `${Math.round(mt)} ${Math.round(mr)} ${Math.round(mb)} ${Math.round(ml)}`;
         const distStr = `T:${Math.round(r.top)} R:${Math.round(window.innerWidth - r.right)} B:${Math.round(window.innerHeight - r.bottom)} L:${Math.round(r.left)}`;

         lastSummary = `${sel} | ${dimStr} | font: ${fontStr} | color: ${fgHex} | bg: ${bgHex} | pad: ${padStr} | margin: ${marStr}`;

         card.textContent = '';
         const head = document.createElement('div');
         head.className = 'fnx-r-head';
         const selEl = document.createElement('span');
         selEl.className = 'fnx-r-sel';
         selEl.textContent = sel;
         const dimEl = document.createElement('span');
         dimEl.className = 'fnx-r-dim';
         dimEl.textContent = dimStr;
         head.append(selEl, dimEl);

         const rowFont = document.createElement('div');
         rowFont.className = 'fnx-r-row';
         rowFont.textContent = 'Font: ' + fontStr;

         const rowColor = document.createElement('div');
         rowColor.className = 'fnx-r-row';
         const sw1 = document.createElement('span');
         sw1.className = 'fnx-r-sw';
         sw1.style.background = cs.color;
         const cTxt1 = document.createElement('span');
         cTxt1.textContent = fgHex;
         const sw2 = document.createElement('span');
         sw2.className = 'fnx-r-sw';
         sw2.style.background = cs.backgroundColor;
         const cTxt2 = document.createElement('span');
         cTxt2.textContent = 'bg ' + bgHex;
         rowColor.append(sw1, cTxt1, sw2, cTxt2);

         const rowBox = document.createElement('div');
         rowBox.className = 'fnx-r-row';
         rowBox.textContent = `Pad: ${padStr}  ·  Margin: ${marStr}`;

         const rowEdge = document.createElement('div');
         rowEdge.className = 'fnx-r-row';
         rowEdge.textContent = `Edges: ${distStr}`;

         card.append(head, rowFont, rowColor, rowBox, rowEdge);
         card.style.display = 'block';

         const cardW = card.offsetWidth || 280;
         const cardH = card.offsetHeight || 110;
         let cx = Math.max(8, Math.min(window.innerWidth - cardW - 8, r.left));
         let cy = r.bottom + 10;
         if (cy + cardH > window.innerHeight - 8) {
            cy = Math.max(8, r.top - cardH - 10);
         }
         card.style.left = Math.round(cx) + 'px';
         card.style.top = Math.round(cy) + 'px';
      };

      const onMove = (e) => {
         const el = document.elementFromPoint(e.clientX, e.clientY);
         if (el && el !== lastEl) updateTarget(el);
      };
      const onScrollOrResize = () => {
         if (lastEl && lastEl.isConnected) updateTarget(lastEl);
      };
      const onClick = (e) => {
         e.preventDefault();
         e.stopPropagation();
         if (lastSummary) {
            try {
               const p = navigator.clipboard && navigator.clipboard.writeText(lastSummary);
               if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch (_) {}
            banner.textContent = (isZh() ? '已复制样式摘要：' : 'Copied CSS summary: ') + lastSummary.slice(0, 72);
         }
      };
      const onKey = (e) => {
         if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            stopDevRuler();
         }
      };

      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('scroll', onScrollOrResize, true);
      window.addEventListener('resize', onScrollOrResize, true);
      window.addEventListener('click', onClick, true);
      window.addEventListener('keydown', onKey, true);
      devRulerCleanups.push(
         () => window.removeEventListener('mousemove', onMove, true),
         () => window.removeEventListener('scroll', onScrollOrResize, true),
         () => window.removeEventListener('resize', onScrollOrResize, true),
         () => window.removeEventListener('click', onClick, true),
         () => window.removeEventListener('keydown', onKey, true),
      );
   }

   let jsonViewerMounted = false;
   function initJsonResponseViewer() {
      if (jsonViewerMounted) return;
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
      if (!document.body) return;

      const ct = String(document.contentType || '').toLowerCase();
      const isJsonCt = ct === 'application/json' || ct.endsWith('+json') || ct === 'text/json';
      let rawText = '';

      if (isJsonCt) {
         rawText = (document.body.innerText || document.body.textContent || '').trim();
      } else {
         const kids = Array.from(document.body.children || []).filter(
            (el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE' && el.id !== '__fynexo_dev_drawer__' && el.id !== '__fynexo_dev_ruler__',
         );
         if (kids.length === 1 && kids[0].tagName === 'PRE') {
            rawText = (kids[0].textContent || '').trim();
         } else if (kids.length === 0) {
            rawText = (document.body.textContent || '').trim();
         } else {
            return;
         }
      }

      if (!rawText || rawText.length < 2 || rawText.length > 2 * 1024 * 1024) return;
      const firstCh = rawText[0];
      if (firstCh !== '{' && firstCh !== '[') return;

      let parsed;
      try {
         parsed = __fnxJsonParse(rawText);
      } catch (_) {
         return;
      }

      jsonViewerMounted = true;
      const prettyText = __fnxJsonStringify(parsed, null, 2);
      const byteLen = rawText.length;
      const zh = isZh();

      const host = document.createElement('div');
      host.id = '__fynexo_json_viewer__';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483640;display:block;';
      const shadow = host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = [
         ':host{--bg:#0d1017;--bar:#141824;--surf:#1a2030;--fg:#e5e9f0;--muted:#8892a8;--bdr:rgba(255,255,255,0.09);--acc:#818cf8;--k:#93c5fd;--str:#86efac;--num:#fbbf24;--bool:#f472b6;--nil:#94a3b8;}',
         '@media(prefers-color-scheme:light){:host{--bg:#f8fafc;--bar:#ffffff;--surf:#f1f5f9;--fg:#0f172a;--muted:#64748b;--bdr:rgba(15,23,42,0.1);--acc:#4f46e5;--k:#1d4ed8;--str:#15803d;--num:#b45309;--bool:#be185d;--nil:#64748b;}}',
         '.wrap{display:flex;flex-direction:column;height:100vh;width:100vw;background:var(--bg);color:var(--fg);font:13px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;}',
         '.bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;background:var(--bar);border-bottom:1px solid var(--bdr);font-family:system-ui,-apple-system,sans-serif;}',
         '.badge{background:color-mix(in srgb,var(--acc) 18%,transparent);color:var(--acc);border:1px solid color-mix(in srgb,var(--acc) 40%,transparent);border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700;letter-spacing:0.04em;}',
         '.meta{color:var(--muted);font-size:12px;margin-right:auto;}',
         '.inp{background:var(--surf);color:var(--fg);border:1px solid var(--bdr);border-radius:7px;padding:4px 9px;font-size:12px;width:210px;outline:none;}',
         '.inp:focus{border-color:var(--acc);}',
         '.btn{background:var(--surf);color:var(--fg);border:1px solid var(--bdr);border-radius:7px;padding:4px 9px;font-size:12px;cursor:pointer;}',
         '.btn:hover{border-color:var(--acc);color:var(--acc);}',
         '.btn.on{background:color-mix(in srgb,var(--acc) 18%,transparent);border-color:var(--acc);color:var(--acc);}',
         '.body{flex:1;overflow:auto;padding:14px 18px 40px;}',
         '.raw{margin:0;white-space:pre-wrap;word-break:break-word;font-size:12.5px;line-height:1.55;}',
         '.node{margin-left:18px;border-left:1px dashed var(--bdr);padding-left:8px;}',
         '.root-node{margin-left:0;border-left:none;padding-left:0;}',
         '.line{display:flex;align-items:baseline;gap:5px;padding:1px 4px;border-radius:4px;}',
         '.line:hover{background:color-mix(in srgb,var(--fg) 5%,transparent);}',
         '.line.hit{background:color-mix(in srgb,var(--acc) 22%,transparent);}',
         '.tog{cursor:pointer;user-select:none;color:var(--muted);width:14px;display:inline-block;text-align:center;}',
         '.k{color:var(--k);}',
         '.str{color:var(--str);word-break:break-all;}',
         '.num{color:var(--num);}',
         '.bool{color:var(--bool);}',
         '.nil{color:var(--nil);font-style:italic;}',
         '.cnt{color:var(--muted);font-size:11.5px;}',
         '.acts{opacity:0;display:inline-flex;gap:4px;margin-left:8px;}',
         '.line:hover .acts{opacity:1;}',
         '.act{background:var(--surf);color:var(--muted);border:1px solid var(--bdr);border-radius:4px;padding:0 5px;font-size:10.5px;cursor:pointer;font-family:system-ui,sans-serif;}',
         '.act:hover{color:var(--acc);border-color:var(--acc);}',
      ].join('');
      shadow.appendChild(styleEl);

      const wrap = document.createElement('div');
      wrap.className = 'wrap';
      const bar = document.createElement('div');
      bar.className = 'bar';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'JSON';
      const meta = document.createElement('span');
      meta.className = 'meta';
      const sizeStr = byteLen < 1024 ? byteLen + ' B' : (byteLen / 1024).toFixed(1) + ' KB';
      const rootCount = Array.isArray(parsed)
         ? (zh ? parsed.length + ' 项数组' : parsed.length + ' items')
         : parsed && typeof parsed === 'object'
           ? (zh ? Object.keys(parsed).length + ' 个字段' : Object.keys(parsed).length + ' keys')
           : '';
      meta.textContent = sizeStr + (rootCount ? ' · ' + rootCount : '');

      const searchInp = document.createElement('input');
      searchInp.type = 'text';
      searchInp.className = 'inp';
      searchInp.placeholder = zh ? '搜索键名或值…' : 'Filter keys or values...';

      const btnExpand = document.createElement('button');
      btnExpand.type = 'button';
      btnExpand.className = 'btn';
      btnExpand.textContent = zh ? '全部展开' : 'Expand All';

      const btnCollapse = document.createElement('button');
      btnCollapse.type = 'button';
      btnCollapse.className = 'btn';
      btnCollapse.textContent = zh ? '全部折叠' : 'Collapse';

      const btnCopy = document.createElement('button');
      btnCopy.type = 'button';
      btnCopy.className = 'btn';
      btnCopy.textContent = zh ? '复制格式化 JSON' : 'Copy Pretty';

      const btnRaw = document.createElement('button');
      btnRaw.type = 'button';
      btnRaw.className = 'btn';
      btnRaw.textContent = 'Raw';

      bar.append(badge, meta, searchInp, btnExpand, btnCollapse, btnCopy, btnRaw);

      const body = document.createElement('div');
      body.className = 'body';
      wrap.append(bar, body);
      shadow.appendChild(wrap);

      let showRaw = false;
      let defaultExpandDepth = 2;
      let searchTerm = '';

      const copyWithFeedback = (btn, text) => {
         try {
            const p = navigator.clipboard && navigator.clipboard.writeText(text);
            if (p && typeof p.catch === 'function') p.catch(() => {});
         } catch (_) {}
         if (!btn.dataset.origLabel) {
            btn.dataset.origLabel = btn.textContent || '';
         }
         if (btn.__fnxCopyTimer) {
            clearTimeout(btn.__fnxCopyTimer);
         }
         btn.textContent = zh ? '已复制' : 'Copied';
         btn.__fnxCopyTimer = setTimeout(() => {
            btn.textContent = btn.dataset.origLabel || '';
            btn.__fnxCopyTimer = 0;
         }, 900);
      };

      const makeActs = (pathStr, val) => {
         const acts = document.createElement('span');
         acts.className = 'acts';
         const bPath = document.createElement('button');
         bPath.type = 'button';
         bPath.className = 'act';
         bPath.textContent = zh ? '复制路径' : 'Path';
         bPath.title = pathStr;
         bPath.addEventListener('click', (e) => {
            e.stopPropagation();
            copyWithFeedback(bPath, pathStr);
         });
         const bVal = document.createElement('button');
         bVal.type = 'button';
         bVal.className = 'act';
         bVal.textContent = zh ? '复制值' : 'Value';
         bVal.addEventListener('click', (e) => {
            e.stopPropagation();
            const txt = typeof val === 'string' ? val : __fnxJsonStringify(val, null, 2);
            copyWithFeedback(bVal, txt);
         });
         acts.append(bPath, bVal);
         return acts;
      };

      let renderedNodes = 0;
      const MAX_NODES = 5000;

      const renderNode = (keyLabel, val, pathStr, depth) => {
         const box = document.createElement('div');
         box.className = depth === 0 ? 'node root-node' : 'node';
         renderedNodes++;
         if (renderedNodes > MAX_NODES) {
            const cap = document.createElement('div');
            cap.className = 'cnt';
            cap.textContent = zh ? '…节点过多，可切换到 Raw 查看完整原文' : '...truncated (switch to Raw for full payload)';
            box.appendChild(cap);
            return box;
         }

         const isArr = Array.isArray(val);
         const isObj = val !== null && typeof val === 'object';
         const q = searchTerm;
         const keyMatch = q && keyLabel !== null && String(keyLabel).toLowerCase().includes(q);
         const primStr = !isObj ? (val === null ? 'null' : String(val)) : '';
         const valMatch = q && !isObj && primStr.toLowerCase().includes(q);

         const line = document.createElement('div');
         line.className = keyMatch || valMatch ? 'line hit' : 'line';

         if (isObj) {
            const entries = isArr ? val.map((v, i) => [i, v]) : Object.keys(val).map((k) => [k, val[k]]);
            let expanded = q ? true : depth < defaultExpandDepth;
            const tog = document.createElement('span');
            tog.className = 'tog';
            tog.textContent = entries.length ? (expanded ? '▾' : '▸') : '';
            line.appendChild(tog);

            if (keyLabel !== null) {
               const kEl = document.createElement('span');
               kEl.className = 'k';
               kEl.textContent = (typeof keyLabel === 'number' ? keyLabel : '"' + keyLabel + '"') + ': ';
               line.appendChild(kEl);
            }
            const openBr = document.createElement('span');
            openBr.textContent = isArr ? '[' : '{';
            const cnt = document.createElement('span');
            cnt.className = 'cnt';
            cnt.textContent = entries.length === 0
               ? (isArr ? ']' : '}')
               : expanded
                 ? ''
                 : (isArr ? ` ${entries.length} ]` : ` ${entries.length} }`);
            line.append(openBr, cnt, makeActs(pathStr || '$', val));
            box.appendChild(line);

            const childrenWrap = document.createElement('div');
            let builtChildren = false;
            const buildChildren = () => {
               if (builtChildren) return;
               builtChildren = true;
               for (let i = 0; i < entries.length; i++) {
                  const [ek, ev] = entries[i];
                  const childPath = isArr
                     ? (pathStr ? pathStr + '[' + ek + ']' : '[' + ek + ']')
                     : (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(String(ek))
                       ? (pathStr ? pathStr + '.' + ek : String(ek))
                       : (pathStr ? pathStr + '[' + __fnxJsonStringify(String(ek)) + ']' : '[' + __fnxJsonStringify(String(ek)) + ']'));
                  childrenWrap.appendChild(renderNode(ek, ev, childPath, depth + 1));
                  if (renderedNodes > MAX_NODES) break;
               }
               const closeLine = document.createElement('div');
               closeLine.className = 'line';
               closeLine.textContent = isArr ? ']' : '}';
               childrenWrap.appendChild(closeLine);
            };
            if (entries.length > 0 && expanded) buildChildren();
            childrenWrap.style.display = expanded ? 'block' : 'none';
            box.appendChild(childrenWrap);

            if (entries.length > 0) {
               const toggleFn = () => {
                  expanded = !expanded;
                  if (expanded) buildChildren();
                  childrenWrap.style.display = expanded ? 'block' : 'none';
                  tog.textContent = expanded ? '▾' : '▸';
                  cnt.textContent = expanded ? '' : (isArr ? ` ${entries.length} ]` : ` ${entries.length} }`);
               };
               tog.addEventListener('click', toggleFn);
               line.addEventListener('dblclick', toggleFn);
            }
         } else {
            const pad = document.createElement('span');
            pad.className = 'tog';
            line.appendChild(pad);
            if (keyLabel !== null) {
               const kEl = document.createElement('span');
               kEl.className = 'k';
               kEl.textContent = (typeof keyLabel === 'number' ? keyLabel : '"' + keyLabel + '"') + ': ';
               line.appendChild(kEl);
            }
            const vEl = document.createElement('span');
            if (val === null) {
               vEl.className = 'nil';
               vEl.textContent = 'null';
            } else if (typeof val === 'string') {
               vEl.className = 'str';
               vEl.textContent = __fnxJsonStringify(val);
            } else if (typeof val === 'number') {
               vEl.className = 'num';
               vEl.textContent = String(val);
            } else if (typeof val === 'boolean') {
               vEl.className = 'bool';
               vEl.textContent = String(val);
            } else {
               vEl.textContent = String(val);
            }
            line.append(vEl, makeActs(pathStr || '$', val));
            box.appendChild(line);
         }
         return box;
      };

      const render = () => {
         body.textContent = '';
         if (showRaw) {
            const pre = document.createElement('pre');
            pre.className = 'raw';
            pre.textContent = prettyText;
            body.appendChild(pre);
            return;
         }
         renderedNodes = 0;
         body.appendChild(renderNode(null, parsed, '', 0));
      };

      btnExpand.addEventListener('click', () => {
         showRaw = false;
         btnRaw.classList.remove('on');
         defaultExpandDepth = 99;
         render();
      });
      btnCollapse.addEventListener('click', () => {
         showRaw = false;
         btnRaw.classList.remove('on');
         defaultExpandDepth = 1;
         render();
      });
      btnCopy.addEventListener('click', () => copyWithFeedback(btnCopy, prettyText));
      btnRaw.addEventListener('click', () => {
         showRaw = !showRaw;
         btnRaw.classList.toggle('on', showRaw);
         render();
      });
      let searchTimer = null;
      searchInp.addEventListener('input', () => {
         if (searchTimer) clearTimeout(searchTimer);
         searchTimer = setTimeout(() => {
            searchTerm = searchInp.value.trim().toLowerCase();
            if (showRaw) {
               showRaw = false;
               btnRaw.classList.remove('on');
            }
            render();
         }, 140);
      });

      render();
      document.documentElement.appendChild(host);
      applyPageRules();
   }

   // Safe No-Op Chrome Bridges (owned by hud_webview in Dual-WebView mode)
   exposeBridge('__fynexo_toast__', function () {});
   exposeBridge('__fynexo_set_downloads__', function () {});
   exposeBridge('__fynexo_trigger_progress__', function () {});
   exposeBridge('__fynexo_finish_progress__', function () {});
   exposeBridge('__fynexo_set_nav_state__', function () {});
   exposeBridge('__fynexo_hud_action__', function () {});
   exposeBridge('__fynexo_set_page_meta__', function () {});

   // Boot Sync & Paint-Ready Handshake
   let domReadyForPaint = document.readyState !== 'loading';
   let paintReadyScheduled = false;
   let paintReadySent = false;

   function notifyTabPaintReady() {
      if (paintReadySent) return;
      paintReadySent = true;
      sendIpc({ type: 'TAB_PAINT_READY' });
   }

   function schedulePaintReadyFrames() {
      if (paintReadyScheduled || paintReadySent) return;
      paintReadyScheduled = true;
      const safety = setTimeout(notifyTabPaintReady, 120);
      const fire = () => {
         clearTimeout(safety);
         notifyTabPaintReady();
      };
      if (typeof window.requestAnimationFrame === 'function') {
         window.requestAnimationFrame(() => window.requestAnimationFrame(fire));
      } else {
         fire();
      }
   }

   function maybeSchedulePaintReady(forceWithoutBoot) {
      if (paintReadyScheduled || paintReadySent || !domReadyForPaint) return;
      if (bootSyncDone || forceWithoutBoot) schedulePaintReadyFrames();
   }

   onBootSyncDoneCb = () => maybeSchedulePaintReady(false);

   function sendBootSyncWhenReady(retries) {
      if (__fnxIpcPost || (window.ipc && typeof window.ipc.postMessage === 'function')) {
         sendIpc({ type: 'BOOT_SYNC' });
      } else if (retries < 30) {
         setTimeout(() => sendBootSyncWhenReady(retries + 1), 40);
      }
   }

   function onDomReady() {
      domReadyForPaint = true;
      applyPageRules(true);
      applySiteRules();
      syncSiteMediaRate();
      syncExtensions();
      cachedReaderable = detectReaderable();
      initJsonResponseViewer();
      reportTitleAndUrl(true);
      maybeSchedulePaintReady(false);
      setTimeout(() => {
         applyPageRules(true);
         maybeSchedulePaintReady(true);
      }, 280);

      try {
         const titleEl = document.querySelector('title');
         if (titleEl) {
            new MutationObserver(() => reportTitleAndUrl(false)).observe(titleEl, { childList: true });
         }
      } catch (_) {}
   }

   applyPageRules();
   applySiteRules();
   sendBootSyncWhenReady(0);

   if (!domReadyForPaint) {
      document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
   } else {
      onDomReady();
   }
   window.addEventListener(
      'load',
      () => {
         cachedReaderable = detectReaderable();
         applyPageRules(true);
         reportTitleAndUrl(false);
         reportContentPageMetaRef(true);
      },
      { once: true },
   );
})();
