use crate::config::{
    builtin_theme_presets, default_bangs, default_mode_profiles, default_search_engines, ComponentStyles, KeybindsConfig,
};

const SAFE_MATH_HELPER: &str = r#"function evalSafeMathExpr(raw) {
   const src = String(raw || '').trim().replace(/×/g, '*').replace(/÷/g, '/');
   if (!src || src.length > 80 || !/^[0-9+\-*/().%\s^,]+$/.test(src)) return null;
   if (!/[0-9]/.test(src) || !/[+\-*/%^]/.test(src.replace(/^\s*-/, ''))) return null;
   const toks = src.replace(/,/g, '').replace(/\*\*/g, '^').match(/\d+\.?\d*|\.\d+|[+\-*/%^()]/g);
   if (!toks || toks.join('').length < src.replace(/[\s,]/g, '').replace(/\*\*/g, '^').length) return null;
   let pos = 0;
   let guard = 0;
   function peek() { return toks[pos]; }
   function parseExpr() {
      let v = parseTerm();
      while (peek() === '+' || peek() === '-') {
         const op = toks[pos++];
         const r = parseTerm();
         v = op === '+' ? v + r : v - r;
      }
      return v;
   }
   function parseTerm() {
      let v = parsePow();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
         const op = toks[pos++];
         const r = parsePow();
         v = op === '*' ? v * r : op === '/' ? v / r : v % r;
      }
      return v;
   }
   function parsePow() {
      const base = parseUnary();
      if (peek() === '^') {
         pos++;
         return Math.pow(base, parsePow());
      }
      return base;
   }
   function parseUnary() {
      if (++guard > 200) throw new Error('deep');
      if (peek() === '-') { pos++; return -parseUnary(); }
      if (peek() === '+') { pos++; return parseUnary(); }
      if (peek() === '(') {
         pos++;
         const v = parseExpr();
         if (peek() !== ')') throw new Error('paren');
         pos++;
         return v;
      }
      const n = parseFloat(toks[pos++]);
      if (!isFinite(n)) throw new Error('num');
      return n;
   }
   try {
      const v = parseExpr();
      if (pos !== toks.length || !isFinite(v)) return null;
      const rounded = Math.round(v * 1e10) / 1e10;
      return { value: rounded, text: rounded.toLocaleString('en-US', { maximumFractionDigits: 10 }) };
   } catch (_) {
      return null;
   }
}

function serializeRichRaw(el) {
   let out = '';
   if (!el || !el.childNodes) return out;
   el.childNodes.forEach((n) => {
      if (n.nodeType === 3) out += n.textContent || '';
      else if (n.nodeType === 1 && n.tagName === 'CODE') out += '`' + (n.textContent || '') + '`';
      else if (n.nodeType === 1) out += n.textContent || '';
   });
   return out;
}

function setRichI18nText(el, zhText, enText, zh) {
   if (!el) return;
   if (el.dataset.enRaw === undefined) {
      el.dataset.enRaw = (enText !== undefined && enText !== null) ? String(enText) : serializeRichRaw(el);
   }
   const raw = zh ? String(zhText || el.dataset.enRaw) : ((enText !== undefined && enText !== null) ? String(enText) : el.dataset.enRaw);
   el.textContent = '';
   const re = /`([^`]+)`/g;
   let lastIdx = 0;
   let m;
   while ((m = re.exec(raw)) !== null) {
      if (m.index > lastIdx) {
         el.appendChild(document.createTextNode(raw.slice(lastIdx, m.index)));
      }
      const code = document.createElement('code');
      code.textContent = m[1];
      el.appendChild(code);
      lastIdx = m.index + m[0].length;
   }
   if (lastIdx < raw.length) {
      el.appendChild(document.createTextNode(raw.slice(lastIdx)));
   }
}

function applySelectOptionsI18n(selectId, zhMap, enMap, zh) {
   const sel = document.getElementById(selectId);
   if (!sel) return;
   const map = zh ? zhMap : enMap;
   if (!map) return;
   Array.from(sel.options).forEach((o) => {
      if (map[o.value] !== undefined) o.textContent = map[o.value];
   });
}

function syncDocLangAndTitle(zh, zhTitle, enTitle) {
   try {
      if (document.documentElement) {
         document.documentElement.lang = zh ? 'zh-CN' : 'en';
      }
      if (zhTitle && enTitle) {
         document.title = zh ? zhTitle : enTitle;
      }
   } catch (_) {}
}"#;

const INTERNAL_PAGES_TOKENS_HELPER: &str = r#"function applyGlobalDesignTokens(stylesObj) {
   try {
      const root = document.documentElement;
      if (!root) return;
      const tk = (stylesObj && stylesObj.tokens) || {};
      const rScaleRaw = Number(tk.radius_scale);
      const rScale = Number.isFinite(rScaleRaw) ? Math.max(0, Math.min(2, rScaleRaw)) : 1;
      const fScaleRaw = Number(tk.font_size_scale);
      const fScale = Number.isFinite(fScaleRaw) ? Math.max(0.85, Math.min(1.25, fScaleRaw)) : 1;
      const fmtPx = (v) => (Math.round(v * 100) / 100) + 'px';
      const cleanFont = (s) => String(s || '').replace(/[\u0000-\u001f<>{};]/g, '').trim().slice(0, 160);
      const customSans = cleanFont(tk.font_sans);
      const customMono = cleanFont(tk.font_mono);
      if (customSans) root.style.setProperty('--font-sans', customSans);
      else root.style.removeProperty('--font-sans');
      if (customMono) root.style.setProperty('--font-mono', customMono);
      else root.style.removeProperty('--font-mono');
      root.style.setProperty('--r-xs', fmtPx(4 * rScale));
      root.style.setProperty('--r-sm', fmtPx(6 * rScale));
      root.style.setProperty('--r-md', fmtPx(8 * rScale));
      root.style.setProperty('--r-lg', fmtPx(12 * rScale));
      root.style.setProperty('--r-xl', fmtPx(16 * rScale));
      root.style.setProperty('--t-2xs', fmtPx(11 * fScale));
      root.style.setProperty('--t-xs', fmtPx(12 * fScale));
      root.style.setProperty('--t-sm', fmtPx(13 * fScale));
      root.style.setProperty('--t-md', fmtPx(14 * fScale));
      root.style.setProperty('--t-lg', fmtPx(16 * fScale));
      root.style.setProperty('--t-xl', fmtPx(20 * fScale));
      const incog = /^#[0-9a-f]{6}$/i.test(String(tk.incognito_accent || '').trim())
         ? String(tk.incognito_accent).trim()
         : '#8b5cf6';
      root.style.setProperty('--fnx-incog-accent', incog);
      const iconStyle = ['thin', 'bold', 'rounded'].includes(String(tk.icon_style || '').toLowerCase())
         ? String(tk.icon_style).toLowerCase()
         : 'regular';
      const iconStrokeMap = { thin: '1.1', regular: '1.45', bold: '1.95', rounded: '1.6' };
      root.dataset.iconStyle = iconStyle;
      root.style.setProperty('--fnx-icon-stroke', iconStrokeMap[iconStyle] || '1.45');
      const brand = String(tk.brand_name || '').trim();
      window.__fynexo_brand_name__ = brand || 'Fynexo';
      const animRaw = Number(tk.animation_speed);
      const animSpd = Number.isFinite(animRaw) ? Math.max(0, Math.min(2, animRaw)) : 1;
      root.style.setProperty('--dur', Math.round(180 * animSpd) + 'ms');
      root.style.setProperty('--dur-fast', Math.round(120 * animSpd) + 'ms');
      const instantCss = animSpd === 0 ? '*,*::before,*::after{animation-duration:0.01ms!important;transition-duration:0.01ms!important;}' : '';
      let instEl = document.getElementById('__fynexo_instant_anim_css__');
      if (instantCss) {
         if (!instEl && document.head) {
            instEl = document.createElement('style');
            instEl.id = '__fynexo_instant_anim_css__';
            document.head.appendChild(instEl);
         }
         if (instEl && instEl.textContent !== instantCss) instEl.textContent = instantCss;
      } else if (instEl) {
         instEl.textContent = '';
      }
      const sbStyle = ['thin', 'hidden'].includes(String(tk.scrollbar_style || '').toLowerCase())
         ? String(tk.scrollbar_style).toLowerCase()
         : 'default';
      root.dataset.scrollbarStyle = sbStyle;
      const sbCss =
         sbStyle === 'hidden'
            ? 'html,body,*{scrollbar-width:none!important;}*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}'
            : sbStyle === 'thin'
              ? 'html,body,*{scrollbar-width:thin!important;}*::-webkit-scrollbar{width:7px!important;height:7px!important;}*::-webkit-scrollbar-thumb{background:rgba(130,140,165,0.45);border-radius:999px;}'
              : '';
      let sbEl = document.getElementById('__fynexo_scrollbar_css__');
      if (sbCss) {
         if (!sbEl && document.head) {
            sbEl = document.createElement('style');
            sbEl.id = '__fynexo_scrollbar_css__';
            document.head.appendChild(sbEl);
         }
         if (sbEl && sbEl.textContent !== sbCss) sbEl.textContent = sbCss;
      } else if (sbEl) {
         sbEl.textContent = '';
      }
      if (Math.abs(fScale - 1) > 0.005) {
         root.style.fontSize = Math.round(fScale * 100) + '%';
      } else {
         root.style.removeProperty('font-size');
      }
      const pagesCss = String(tk.pages_css || '');
      let styleEl = document.getElementById('__fynexo_global_pages_css__');
      if (!styleEl && document.head) {
         styleEl = document.createElement('style');
         styleEl.id = '__fynexo_global_pages_css__';
         document.head.appendChild(styleEl);
      }
      if (styleEl && styleEl.textContent !== pagesCss) {
         styleEl.textContent = pagesCss;
      }
   } catch (_) {}
}"#;

pub fn internal_pages_tokens_script() -> &'static str {
    INTERNAL_PAGES_TOKENS_HELPER
}

pub fn defaults_script() -> String {
    let engines =
        serde_json::to_string(&default_search_engines()).unwrap_or_else(|_| "[]".to_string());
    let bangs = serde_json::to_string(&default_bangs()).unwrap_or_else(|_| "[]".to_string());
    let keybinds =
        serde_json::to_string(&KeybindsConfig::default()).unwrap_or_else(|_| "{}".to_string());
    let styles =
        serde_json::to_string(&ComponentStyles::default()).unwrap_or_else(|_| "{}".to_string());
    let mode_profiles =
        serde_json::to_string(&default_mode_profiles()).unwrap_or_else(|_| "[]".to_string());
    let themes: std::collections::BTreeMap<String, crate::config::ThemeColors> = builtin_theme_presets()
        .into_iter()
        .map(|t| (t.id, t.colors))
        .collect();
    let themes = serde_json::to_string(&themes).unwrap_or_else(|_| "{}".to_string());
    format!(
        "const DEFAULT_ENGINES = {engines};\nconst DEFAULT_BANGS = {bangs};\nconst DEFAULT_KEYBINDS = {keybinds};\nconst DEFAULT_STYLES = {styles};\nconst DEFAULT_MODE_PROFILES = {mode_profiles};\nconst BUILTIN_THEME_COLORS = {themes};\n{SAFE_MATH_HELPER}"
    )
}

/// Slim defaults injected into external `ContentTab` webviews (only keybinds & default colors,
/// avoiding ~10 KB of unused engines/bangs/themes/math helpers on every web page).
pub fn content_defaults_script() -> String {
    let keybinds =
        serde_json::to_string(&KeybindsConfig::default()).unwrap_or_else(|_| "{}".to_string());
    let styles =
        serde_json::to_string(&ComponentStyles::default()).unwrap_or_else(|_| "{}".to_string());
    format!("const DEFAULT_KEYBINDS = {keybinds};\nconst DEFAULT_STYLES = {styles};")
}
