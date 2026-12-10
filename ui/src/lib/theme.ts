import type { AppConfig, ComponentStyles, ThemeColors } from './types';

export const DEFAULT_DARK_COLORS: Required<Omit<ThemeColors, 'use_custom_colors'>> = {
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
};

export function isLightHex(hex?: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
}

export function contrastOnAccent(accent?: string): string {
  const m = String(accent || '').trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.185 ? '#0b0e17' : '#ffffff';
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
  const src = useCustom ? (styles?.colors || {}) : (activeTheme || {});
  const d = DEFAULT_DARK_COLORS;

  const bg = src.bg || d.bg;
  const panel = src.panel || d.panel;
  const surface = src.surface || d.surface;
  const elevated = src.elevated || d.elevated;
  const border = src.border || d.border;
  const borderHover = src.border_hover || d.border_hover;
  const fg = src.fg || d.fg;
  const secondary = src.secondary || d.secondary;
  const muted = src.muted || d.muted;
  const accent = src.accent || d.accent;
  const accentBg = src.accent_bg || d.accent_bg;
  const hover = src.hover || d.hover;
  const tabActive = src.tab_active || d.tab_active;
  const light = isLightHex(bg);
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
    '--fnx-accent-soft': `color-mix(in srgb, ${accent} ${light ? '14%' : '18%'}, transparent)`,
    '--fnx-on-accent': onAccent,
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
