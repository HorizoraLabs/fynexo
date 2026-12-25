import type { AppConfig, ComponentStyles, ThemeColors } from './types';

export const DEFAULT_DARK_COLORS: Required<Omit<ThemeColors, 'use_custom_colors'>> = {
  bg: '#0d0e12',
  panel: '#16181e',
  surface: '#12141a',
  elevated: '#1e2129',
  border: '#242731',
  border_hover: '#444651',
  fg: '#eaecef',
  secondary: '#b4b8c4',
  muted: '#8a8f9e',
  accent: '#5e6ad2',
  accent_bg: '#1e234e',
  hover: '#1b1e26',
  tab_active: '#16181e',
  tab_inactive: 'transparent',
};

function parseHexRgb(hex?: string): [number, number, number] | null {
  const raw = String(hex || '').trim();
  const m6 = raw.match(/^#([0-9a-f]{6})$/i);
  if (m6) {
    const n = parseInt(m6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m3 = raw.match(/^#([0-9a-f]{3})$/i);
  if (m3) {
    const [r, g, b] = m3[1].split('').map((c) => parseInt(c + c, 16));
    return [r, g, b];
  }
  return null;
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255];
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatioRgb(
  a: [number, number, number],
  b: [number, number, number],
): number {
  const la = relLuminance(a);
  const lb = relLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function mixHexColors(baseHex: string, tintHex: string, ratio: number): string {
  const a = parseHexRgb(baseHex);
  const b = parseHexRgb(tintHex);
  if (!a || !b) return baseHex;
  return rgbToHex([
    a[0] + (b[0] - a[0]) * ratio,
    a[1] + (b[1] - a[1]) * ratio,
    a[2] + (b[2] - a[2]) * ratio,
  ]);
}

/**
 * Ensures an accent color maintains WCAG contrast against the active theme surface
 * while preserving hue & saturation (lifts dark picks on dark themes; darkens pale picks on light themes).
 */
export function ensureAccentContrast(
  fgHex: string,
  bgHex: string,
  minContrast: number,
  lightSurface: boolean,
): string {
  const fg = parseHexRgb(fgHex);
  const bg = parseHexRgb(bgHex);
  if (!fg || !bg) return fgHex;
  if (contrastRatioRgb(fg, bg) >= minContrast) return rgbToHex(fg);
  const [h, s, l] = rgbToHsl(fg);
  let lo = lightSurface ? 0.04 : l;
  let hi = lightSurface ? l : 0.96;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    const ok = contrastRatioRgb(hslToRgb([h, s, mid]), bg) >= minContrast;
    if (lightSurface) {
      if (ok) lo = mid;
      else hi = mid;
    } else {
      if (ok) hi = mid;
      else lo = mid;
    }
  }
  return rgbToHex(hslToRgb([h, s, lightSurface ? lo : hi]));
}

export function isLightHex(hex?: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 140;
}

export function contrastOnAccent(accent?: string): string {
  const rgb = parseHexRgb(accent);
  if (!rgb) return '#ffffff';
  return relLuminance(rgb) > 0.185 ? '#0b0e17' : '#ffffff';
}

function upsertUnlayeredStyle(id: string, cssText: string): void {
  let el = document.getElementById(id) as HTMLStyleElement | null;
  if (!cssText.trim()) {
    if (el) el.textContent = '';
    return;
  }
  if (!el) {
    el = document.createElement('style');
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = cssText;
}

export function applyThemeAndTokens(
  styles: ComponentStyles | undefined,
  activeTheme: ThemeColors | undefined,
  config: AppConfig | undefined,
  pageCustomCssId?: string,
  pageCustomCss?: string,
): void {
  const root = document.documentElement;
  const useCustom = !!(styles?.colors?.use_custom_colors);
  const base = activeTheme || {};
  const custom = useCustom ? (styles?.colors || {}) : {};
  const d = DEFAULT_DARK_COLORS;
  const pick = (k: keyof typeof DEFAULT_DARK_COLORS) =>
    String((custom as Record<string, unknown>)[k] || '').trim() ||
    String((base as Record<string, unknown>)[k] || '').trim() ||
    d[k];

  const bg = pick('bg');
  const panel = pick('panel');
  const surface = pick('surface');
  const elevated = pick('elevated');
  const border = pick('border');
  const borderHover = pick('border_hover');
  const fg = pick('fg');
  const secondary = pick('secondary');
  const muted = pick('muted');
  const rawAccent = pick('accent');
  const hover = pick('hover');
  const tabActive = pick('tab_active');
  const light = isLightHex(bg);
  // Automatically lift overly dark accents on dark themes (and darken pale accents on light themes)
  // so buttons, switches, indicator bars, and tinted pills never lose visibility.
  const accent = ensureAccentContrast(rawAccent, panel, 3.7, light);
  const accentAdapted = accent.toLowerCase() !== rawAccent.trim().toLowerCase();
  const explicitAccentBg =
    String((custom as Record<string, unknown>).accent_bg || '').trim() ||
    String((base as Record<string, unknown>).accent_bg || '').trim();
  const customAccentActive =
    useCustom && Boolean(String((custom as Record<string, unknown>).accent || '').trim());
  const accentBg =
    accentAdapted || customAccentActive || !explicitAccentBg
      ? mixHexColors(panel, accent, light ? 0.13 : 0.18)
      : explicitAccentBg;
  const accentText = ensureAccentContrast(
    ensureAccentContrast(accent, panel, 5.2, light),
    accentBg,
    5.5,
    light,
  );
  const onAccent = contrastOnAccent(accent);

  if (light) {
    root.setAttribute('data-theme-kind', 'light');
  } else {
    root.removeAttribute('data-theme-kind');
  }

  root.classList.toggle('zero-fx', !!config?.enforce_perf);
  root.classList.toggle('reduce-motion', !!config?.reduce_animations);
  root.classList.toggle('is-incognito', !!config?.incognito);

  const vars: Record<string, string> = {
    '--fnx-bg': bg,
    '--fnx-panel': panel,
    '--fnx-surface': surface,
    '--fnx-elevated': elevated,
    '--fnx-border': border,
    '--fnx-border-hover': borderHover,
    '--fnx-fg': fg,
    '--fnx-secondary': secondary,
    '--fnx-muted': muted,
    '--fnx-faint': muted,
    '--fnx-accent': accent,
    '--fnx-accent-bg': accentBg,
    '--fnx-accent-text': accentText,
    '--fnx-accent-soft': `color-mix(in srgb, ${accent} ${light ? '14%' : '18%'}, transparent)`,
    '--fnx-on-accent': onAccent,
    '--fnx-scrim': light ? 'rgba(15, 18, 28, 0.28)' : 'rgba(5, 6, 10, 0.54)',
    '--fnx-hover': hover,
    '--fnx-tab-active': tabActive,
    '--fnx-hairline': `color-mix(in srgb, ${fg} ${light ? '9%' : '8%'}, transparent)`,
    '--fnx-hairline-hover': `color-mix(in srgb, ${fg} ${light ? '18%' : '16%'}, transparent)`,
    '--fnx-divider': `color-mix(in srgb, ${fg} ${light ? '7%' : '6%'}, transparent)`,
    '--fnx-btn-bg': `color-mix(in srgb, ${fg} ${light ? '4%' : '5%'}, transparent)`,
    '--fnx-btn-bg-hover': `color-mix(in srgb, ${fg} ${light ? '9%' : '10%'}, transparent)`,
    '--fnx-btn-top': light ? 'rgba(255, 255, 255, 0.9)' : `color-mix(in srgb, ${fg} 15%, transparent)`,
    '--nt-bg': bg,
    '--nt-surface': panel,
    '--nt-elevated': elevated,
    '--nt-hover': hover,
    '--nt-hairline': `color-mix(in srgb, ${fg} ${light ? '9%' : '8%'}, transparent)`,
    '--nt-hairline-hover': `color-mix(in srgb, ${fg} ${light ? '18%' : '16%'}, transparent)`,
    '--nt-top-highlight': light ? 'rgba(255, 255, 255, 0.9)' : `color-mix(in srgb, ${fg} 15%, transparent)`,
    '--nt-fg': fg,
    '--nt-dim': secondary,
    '--nt-faint': muted,
    '--nt-accent': accent,
    '--nt-on-accent': onAccent,
    '--nt-accent-soft': `color-mix(in srgb, ${accent} ${light ? '14%' : '18%'}, transparent)`,
  };
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }

  // Global design tokens (mirrors src/hud/defaults.rs applyGlobalDesignTokens)
  const tk = styles?.tokens || {};
  const rScaleRaw = Number(tk.radius_scale);
  const rScale = Number.isFinite(rScaleRaw) ? Math.max(0, Math.min(2, rScaleRaw)) : 1;
  const fScaleRaw = Number(tk.font_size_scale);
  const fScale = Number.isFinite(fScaleRaw) ? Math.max(0.85, Math.min(1.25, fScaleRaw)) : 1;
  const fmtPx = (v: number) => `${Math.round(v * 100) / 100}px`;
  const cleanFont = (s?: string) => String(s || '').replace(/[\u0000-\u001f<>{};]/g, '').trim().slice(0, 160);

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

  const brand = String(tk.brand_name || '').trim();
  window.__fynexo_brand_name__ = brand || 'Fynexo';

  // Unlayered user CSS so user rules always override Tailwind @layer utilities without !important.
  // Skip global pages_css when rendering the transparent Desktop HUD chrome webview.
  if (pageCustomCssId !== '__fynexo_user_chrome_css__') {
    upsertUnlayeredStyle('__fynexo_global_pages_css__', String(tk.pages_css || ''));
  }
  if (pageCustomCssId) {
    upsertUnlayeredStyle(pageCustomCssId, String(pageCustomCss || ''));
  }
}
