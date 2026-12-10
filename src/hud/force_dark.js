// Shared Smart Force Dark media/SVG preservation engine.
// Spliced at build time into both runtime.js (Embedded/Android) and content_agent.js (Windows Dual-WebView).
let _fnxDarkCacheHref = '';
let _fnxDarkCacheVal = false;
let _fnxDarkCacheTs = 0;

function isPageAlreadyDark(forceRefresh) {
   try {
      const curHref = String((window.location && window.location.href) || '');
      const now = Date.now();
      const readyState = String((document && document.readyState) || '');
      const isComplete = readyState === 'complete';

      // Never prematurely classify an unloaded document_start page as "light" —
      // wait until <body> exists so native-dark sites (YouTube, GitHub, Discord, etc.)
      // are never inverted into white on initial paint.
      if (!document.body) {
         return true;
      }

      if (!forceRefresh && isComplete && curHref === _fnxDarkCacheHref && now - _fnxDarkCacheTs < 4000) {
         return _fnxDarkCacheVal;
      }

      const envPrefersDark = (() => {
         try {
            return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
         } catch (_) {
            return false;
         }
      })();

      const docEl = document.documentElement;
      const hasDarkHintAttr = (el) => {
         if (!el || !el.getAttribute) return false;
         if (el.hasAttribute && el.hasAttribute('dark')) {
            const dv = String(el.getAttribute('dark') || '').trim().toLowerCase();
            if (dv !== 'false' && dv !== '0' && dv !== 'off' && dv !== 'no') return true;
         }
         const attrs = ['data-theme', 'data-color-mode', 'data-bs-theme', 'data-color-scheme', 'theme'];
         for (let i = 0; i < attrs.length; i++) {
            const val = String(el.getAttribute(attrs[i]) || '').trim().toLowerCase();
            if (!val) continue;
            if (val.includes('light') && val.includes('dark')) continue;
            if (val.includes('dark') || val.includes('night') || val === 'dim' || val === 'black') {
               return true;
            }
            if (val === 'auto' && attrs[i] === 'data-color-mode' && envPrefersDark) {
               return true;
            }
         }
         if (el.classList) {
            const darkClasses = ['dark', 'theme-dark', 'dark-mode', 'dark-theme', 'night-mode', 'is-dark'];
            for (let i = 0; i < darkClasses.length; i++) {
               if (el.classList.contains(darkClasses[i])) return true;
            }
         }
         return false;
      };

      if (hasDarkHintAttr(docEl) || hasDarkHintAttr(document.body)) {
         if (isComplete) {
            _fnxDarkCacheHref = curHref;
            _fnxDarkCacheVal = true;
            _fnxDarkCacheTs = now;
         }
         return true;
      }

      const meta = document.querySelector('meta[name="color-scheme"]');
      let metaDualScheme = false;
      if (meta) {
         const c = (meta.getAttribute('content') || '').toLowerCase();
         if (c.includes('dark') && !c.includes('light')) {
            if (isComplete) {
               _fnxDarkCacheHref = curHref;
               _fnxDarkCacheVal = true;
               _fnxDarkCacheTs = now;
            }
            return true;
         }
         if (c.includes('dark') && c.includes('light')) {
            metaDualScheme = true;
         }
      }

      const pr = document.getElementById('__fynexo_page_rules__');
      const needsDisable =
         !!pr && !pr.disabled && typeof pr.textContent === 'string' && pr.textContent.indexOf('invert(') !== -1;

      const parseLum = (colorStr, requireOpaque) => {
         const s = String(colorStr || '').trim().toLowerCase();
         if (!s || s === 'transparent') return null;
         const rgb = s.match(
            /^rgba?\(\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/,
         );
         if (rgb) {
            let a = rgb[7] !== undefined ? parseFloat(rgb[7]) : 1;
            if (rgb[8] === '%') a /= 100;
            if (requireOpaque && a < 0.12) return null;
            const r = rgb[2] === '%' ? parseFloat(rgb[1]) * 2.55 : parseFloat(rgb[1]);
            const g = rgb[4] === '%' ? parseFloat(rgb[3]) * 2.55 : parseFloat(rgb[3]);
            const b = rgb[6] === '%' ? parseFloat(rgb[5]) * 2.55 : parseFloat(rgb[5]);
            return 0.299 * r + 0.587 * g + 0.114 * b;
         }
         const srgb = s.match(
            /^color\(\s*srgb(?:-linear)?\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/,
         );
         if (srgb) {
            let a = srgb[4] !== undefined ? parseFloat(srgb[4]) : 1;
            if (srgb[5] === '%') a /= 100;
            if (requireOpaque && a < 0.12) return null;
            return (0.299 * parseFloat(srgb[1]) + 0.587 * parseFloat(srgb[2]) + 0.114 * parseFloat(srgb[3])) * 255;
         }
         const ok = s.match(/^okl(?:ch|ab)\(\s*([\d.]+)(%?)\s+[^/)]*(?:\/\s*([\d.]+)(%?))?\s*\)$/);
         if (ok) {
            let a = ok[3] !== undefined ? parseFloat(ok[3]) : 1;
            if (ok[4] === '%') a /= 100;
            if (requireOpaque && a < 0.12) return null;
            const L = ok[2] === '%' ? parseFloat(ok[1]) / 100 : parseFloat(ok[1]);
            return Math.max(0, Math.min(1, L)) * 255;
         }
         const lab = s.match(/^l(?:ab|ch)\(\s*([\d.]+)(%?)\s+[^/)]*(?:\/\s*([\d.]+)(%?))?\s*\)$/);
         if (lab) {
            let a = lab[3] !== undefined ? parseFloat(lab[3]) : 1;
            if (lab[4] === '%') a /= 100;
            if (requireOpaque && a < 0.12) return null;
            const L = parseFloat(lab[1]) / 100;
            return Math.max(0, Math.min(1, L)) * 255;
         }
         return null;
      };
      const checkElBg = (el) => {
         if (!el || !window.getComputedStyle) return null;
         return parseLum(window.getComputedStyle(el).backgroundColor, true);
      };

      let dark = false;
      let sawOpaqueBg = false;
      let rootDualScheme = false;
      if (needsDisable) pr.disabled = true;
      try {
         if (window.getComputedStyle && docEl) {
            const csRoot = String(window.getComputedStyle(docEl).colorScheme || '').toLowerCase();
            if (csRoot === 'dark' || (csRoot.includes('dark') && !csRoot.includes('light'))) {
               dark = true;
            } else if (csRoot.includes('dark') && csRoot.includes('light')) {
               rootDualScheme = true;
            }
         }
         if (!dark) {
            const candidates = [
               document.body,
               docEl,
               document.querySelector('ytd-app, #app, #root, #__next, main, [role="main"]'),
            ];
            for (let i = 0; i < candidates.length; i++) {
               const lum = checkElBg(candidates[i]);
               if (lum !== null) {
                  sawOpaqueBg = true;
                  if (lum < 112) {
                     dark = true;
                  }
                  break;
               }
            }
            if (!dark && !sawOpaqueBg && document.body && window.getComputedStyle) {
               const fgLum = parseLum(window.getComputedStyle(document.body).color, false);
               if (fgLum !== null && fgLum > 195) dark = true;
            }
            if (!dark && !sawOpaqueBg && envPrefersDark && (metaDualScheme || rootDualScheme)) {
               dark = true;
            }
         }
      } finally {
         if (needsDisable) pr.disabled = false;
      }

      // While document is still parsing (before DOMContentLoaded) and has not painted an opaque background,
      // avoid applying invert prematurely. Once interactive (DOMContentLoaded) or complete, classify immediately.
      if (!dark && !sawOpaqueBg && readyState === 'loading') {
         return true;
      }
      if (isComplete || dark) {
         _fnxDarkCacheHref = curHref;
         _fnxDarkCacheVal = dark;
         _fnxDarkCacheTs = now;
      }
      return dark;
   } catch (_) {
      return false;
   }
}

let forceDarkObs = null;
let forceDarkScanTimer = null;
let forceDarkChunkTimer = null;
let forceDarkChecked = typeof WeakSet === 'function' ? new WeakSet() : null;
let forceDarkActive = false;

function isChromaticColorStr(raw) {
   const s = String(raw || '').trim().toLowerCase();
   if (!s || s === 'none' || s === 'transparent' || s === 'currentcolor' || s === 'inherit') return '';
   if (s.startsWith('url(')) return 'grad';
   let r = -1;
   let g = -1;
   let b = -1;
   const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
   if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      r = parseInt(h.slice(0, 2), 16);
      g = parseInt(h.slice(2, 4), 16);
      b = parseInt(h.slice(4, 6), 16);
   } else {
      const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (rgb) {
         r = Number(rgb[1]);
         g = Number(rgb[2]);
         b = Number(rgb[3]);
      }
   }
   if (r < 0) return '';
   return Math.max(r, g, b) - Math.min(r, g, b) >= 26 ? r + ',' + g + ',' + b : '';
}

function isColorfulSvg(svg) {
   try {
      if (svg.querySelector('image, linearGradient, radialGradient')) return true;
      const svgColor = window.getComputedStyle ? String(window.getComputedStyle(svg).color || '') : '';
      const colors = new Set();
      const nodes = svg.querySelectorAll('path, circle, rect, polygon, ellipse, polyline, line');
      const lim = Math.min(nodes.length, 48);
      for (let i = 0; i < lim; i++) {
         const n = nodes[i];
         let fAttr = n.getAttribute('fill');
         let sAttr = n.getAttribute('stroke');
         if (!fAttr && !sAttr && window.getComputedStyle && i < 16) {
            const cs = window.getComputedStyle(n);
            if (cs.fill && cs.fill !== svgColor) fAttr = cs.fill;
            if (cs.stroke && cs.stroke !== svgColor) sAttr = cs.stroke;
         }
         const c1 = isChromaticColorStr(fAttr);
         if (c1) colors.add(c1);
         const c2 = isChromaticColorStr(sAttr);
         if (c2) colors.add(c2);
         if (colors.size >= 2) return true;
      }
      if (colors.size === 1) {
         const rect = svg.getBoundingClientRect();
         if (rect && (rect.width >= 36 || rect.height >= 36)) return true;
      }
   } catch (_) {}
   return false;
}

function scanForceDarkMediaNodes(roots, depth) {
   const isHudOnly = typeof IS_HUD_SHELL !== 'undefined' && IS_HUD_SHELL;
   if (!forceDarkActive || isHudOnly || !document.body || !window.getComputedStyle) return;
   const vw = window.innerWidth || 1280;
   const vh = window.innerHeight || 800;
   let budget = 650;
   let hitBudget = false;
   const skipTags = {
      SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, NOSCRIPT: 1, BR: 1, HR: 1, OPTION: 1,
      PATH: 1, G: 1, RECT: 1, CIRCLE: 1, LINE: 1, POLYGON: 1, POLYLINE: 1, ELLIPSE: 1,
      DEFS: 1, STOP: 1, TSPAN: 1, TITLE: 1, DESC: 1, P: 1, H1: 1, H2: 1, H3: 1, H4: 1,
      H5: 1, H6: 1, B: 1, STRONG: 1, CODE: 1, PRE: 1, SMALL: 1, TR: 1, TD: 1, TH: 1,
      IMG: 1, VIDEO: 1, CANVAS: 1, IFRAME: 1, SOURCE: 1, PICTURE: 1, INPUT: 1, TEXTAREA: 1,
   };
   const writes = [];
   const inspectEl = (el) => {
      if (budget <= 0) {
         hitBudget = true;
         return;
      }
      if (!el || el.nodeType !== 1) return;
      if (el === document.body || el === document.documentElement || el.id === '__fynexo_host__') return;
      const tag = String(el.tagName || '').toUpperCase();
      if (skipTags[tag]) return;
      if (forceDarkChecked && forceDarkChecked.has(el)) return;
      if (forceDarkChecked) forceDarkChecked.add(el);
      budget--;

      if (tag === 'SVG') {
         if (el.parentElement && el.parentElement.closest && el.parentElement.closest('svg, [data-fnx-bg-img="1"]')) {
            return;
         }
         if (isColorfulSvg(el)) {
            if (!el.hasAttribute('data-fnx-color-svg')) writes.push([el, 'data-fnx-color-svg', '1']);
         } else if (el.hasAttribute('data-fnx-color-svg')) {
            writes.push([el, 'data-fnx-color-svg', null]);
         }
         return;
      }

      let bg = '';
      try {
         bg = window.getComputedStyle(el).backgroundImage || '';
      } catch (_) {
         return;
      }
      if (!bg || bg === 'none' || bg.indexOf('url(') === -1) {
         if (el.hasAttribute('data-fnx-bg-img')) writes.push([el, 'data-fnx-bg-img', null]);
         return;
      }
      if (el.parentElement && el.parentElement.closest && el.parentElement.closest('[data-fnx-bg-img="1"]')) {
         if (el.hasAttribute('data-fnx-bg-img')) writes.push([el, 'data-fnx-bg-img', null]);
         return;
      }
      try {
         const r = el.getBoundingClientRect();
         if (!r || r.width < 4 || r.height < 4) {
            return;
         }
         if (r.width >= vw * 0.88 && r.height >= vh * 0.85 && el.children && el.children.length > 3) {
            return;
         }
      } catch (_) {}
      if (!el.hasAttribute('data-fnx-bg-img')) writes.push([el, 'data-fnx-bg-img', '1']);
   };

   for (let rIdx = 0; rIdx < roots.length && budget > 0; rIdx++) {
      const entry = roots[rIdx];
      const shallow = !!(entry && entry.__fnxShallow);
      const root = shallow ? entry.el : entry;
      if (!root || root.nodeType !== 1) continue;
      inspectEl(root);
      if (shallow) continue;
      const all = root.getElementsByTagName ? root.getElementsByTagName('*') : [];
      for (let i = 0; i < all.length; i++) {
         if (budget <= 0) {
            hitBudget = true;
            break;
         }
         inspectEl(all[i]);
      }
   }
   for (let i = 0; i < writes.length; i++) {
      const [el, attr, val] = writes[i];
      if (val === null) el.removeAttribute(attr);
      else el.setAttribute(attr, val);
   }
   if (hitBudget && (depth || 0) < 5 && !forceDarkChunkTimer) {
      forceDarkChunkTimer = setTimeout(() => {
         forceDarkChunkTimer = null;
         if (forceDarkActive && document.body) {
            scanForceDarkMediaNodes([document.body], (depth || 0) + 1);
         }
      }, 90);
   }
}

function syncForceDarkMediaObserver(active) {
   const isHudOnly = typeof IS_HUD_SHELL !== 'undefined' && IS_HUD_SHELL;
   if (isHudOnly) return;
   if (active === forceDarkActive) {
      return;
   }
   forceDarkActive = active;
   if (!active) {
      if (forceDarkObs) {
         try { forceDarkObs.disconnect(); } catch (_) {}
         forceDarkObs = null;
      }
      if (forceDarkScanTimer) {
         clearTimeout(forceDarkScanTimer);
         forceDarkScanTimer = null;
      }
      if (forceDarkChunkTimer) {
         clearTimeout(forceDarkChunkTimer);
         forceDarkChunkTimer = null;
      }
      if (typeof WeakSet === 'function') forceDarkChecked = new WeakSet();
      try {
         const marked = document.querySelectorAll('[data-fnx-bg-img], [data-fnx-color-svg]');
         for (let i = 0; i < marked.length; i++) {
            marked[i].removeAttribute('data-fnx-bg-img');
            marked[i].removeAttribute('data-fnx-color-svg');
         }
      } catch (_) {}
      return;
   }
   if (typeof WeakSet === 'function') forceDarkChecked = new WeakSet();
   if (document.body) scanForceDarkMediaNodes([document.body]);
   if (typeof MutationObserver === 'function' && document.documentElement) {
      const pending = new Set();
      forceDarkObs = new MutationObserver((muts) => {
         if (!forceDarkActive) return;
         for (let i = 0; i < muts.length && pending.size < 200; i++) {
            const m = muts[i];
            if (m.addedNodes && m.addedNodes.length) {
               for (let j = 0; j < m.addedNodes.length && pending.size < 200; j++) {
                  const n = m.addedNodes[j];
                  if (n && n.nodeType === 1 && n.id !== '__fynexo_host__') pending.add(n);
               }
            }
         }
         if (!pending.size || forceDarkScanTimer) return;
         forceDarkScanTimer = setTimeout(() => {
            forceDarkScanTimer = null;
            const batch = Array.from(pending);
            pending.clear();
            scanForceDarkMediaNodes(batch);
         }, 260);
      });
      try {
         forceDarkObs.observe(document.documentElement, {
            childList: true,
            subtree: true,
         });
      } catch (_) {}
   }
}
if (!(typeof IS_HUD_SHELL !== 'undefined' && IS_HUD_SHELL) && !isInternalAny()) {
   const recheckForceDark = (rescanMedia) => {
      if (typeof applyPageRules === 'function') {
         applyPageRules(true);
      }
      if (rescanMedia && forceDarkActive && document.body) {
         if (typeof WeakSet === 'function') forceDarkChecked = new WeakSet();
         scanForceDarkMediaNodes([document.body]);
      }
   };
   window.addEventListener('load', () => {
      recheckForceDark(false);
      setTimeout(() => recheckForceDark(true), 450);
   }, { once: true });
   if (typeof MutationObserver === 'function' && document.documentElement) {
      let _fnxThemeAttrTimer = null;
      const onThemeAttrMut = () => {
         if (!config || !config.force_dark) return;
         if (_fnxThemeAttrTimer) return;
         _fnxThemeAttrTimer = setTimeout(() => {
            _fnxThemeAttrTimer = null;
            if (typeof applyPageRules === 'function') applyPageRules(true);
         }, 80);
      };
      const attrOpts = {
         attributes: true,
         attributeFilter: ['dark', 'class', 'data-theme', 'data-color-mode', 'data-bs-theme', 'data-color-scheme'],
      };
      try {
         const mo = new MutationObserver(onThemeAttrMut);
         mo.observe(document.documentElement, attrOpts);
         const observeBody = () => {
            if (document.body) {
               try { mo.observe(document.body, attrOpts); } catch (_) {}
            }
         };
         if (document.body) observeBody();
         else document.addEventListener('DOMContentLoaded', observeBody, { once: true });
      } catch (_) {}
   }
}
