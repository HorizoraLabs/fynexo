import type { AppConfig, BootPayload, SearchEngineItem, BangItem } from './types';
import { translate } from '@/lib/i18n';

export const DEFAULT_ENGINES: SearchEngineItem[] = [
  { id: 'google', name: 'Google', url: 'https://www.google.com/search?q={query}' },
  { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={query}' },
  { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q={query}' },
  { id: 'baidu', name: 'Baidu', url: 'https://www.baidu.com/s?wd={query}' },
];

export const DEFAULT_BANGS: BangItem[] = [
  { trigger: '!gh', name: 'GitHub', url: 'https://github.com/search?q={query}' },
  { trigger: '!yt', name: 'YouTube', url: 'https://www.youtube.com/results?search_query={query}' },
  { trigger: '!b', name: 'Bilibili', url: 'https://search.bilibili.com/all?keyword={query}' },
  { trigger: '!w', name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search={query}' },
  { trigger: '!rd', name: 'Reddit', url: 'https://www.reddit.com/search/?q={query}' },
  { trigger: '!tr', name: 'Translate', url: 'https://translate.google.com/?sl=auto&tl=zh-CN&text={query}&op=translate' },
];

export function getBootPayload(): BootPayload {
  return (window.__FNX_BOOT__ && typeof window.__FNX_BOOT__ === 'object' ? window.__FNX_BOOT__ : {}) as BootPayload;
}

export function getPlatform(): 'desktop' | 'mobile' {
  if (window.__FNX_PLATFORM__ === 'mobile') return 'mobile';
  try {
    if (document.documentElement?.getAttribute('data-fnx-platform') === 'mobile') {
      return 'mobile';
    }
  } catch {
    // ignore
  }
  return 'desktop';
}

export function sendIpc(data: Record<string, unknown>): void {
  const raw = JSON.stringify(data);
  if (window.ipc && typeof window.ipc.postMessage === 'function') {
    window.ipc.postMessage(raw);
  } else if (window.__TAURI_INTERNALS__?.ipc?.postMessage) {
    window.__TAURI_INTERNALS__.ipc.postMessage(raw);
  }
}

export function isZhLocale(lang?: string): boolean {
  const s = String(lang || '').trim().toLowerCase();
  return !s || s === 'zh' || s.startsWith('zh-') || s.startsWith('zh_');
}

export function syncDocLangAndTitle(zh: boolean, zhTitle: string, enTitle: string): void {
  try {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = zh ? zhTitle : enTitle;
  } catch {
    // ignore
  }
}

export function safeParsedUrl(rawUrl?: string): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'fynexo:') {
      return u;
    }
  } catch {
    // ignore
  }
  return null;
}

export function normalizeUrlInput(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^(https?|fynexo):\/\//i.test(s)) return s;
  if (/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(?::\d+)?/i.test(s)) return `http://${s}`;
  return `https://${s}`;
}

export function isLocalDevHost(rawHost?: string): boolean {
  const h = String(rawHost || '').trim().toLowerCase();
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

function decodePunycodeLabel(input: string): string {
  const base = 36;
  const tMin = 1;
  const tMax = 26;
  const skew = 38;
  const damp = 700;
  let n = 128;
  let i = 0;
  let bias = 72;
  const out: number[] = [];
  const delim = input.lastIndexOf('-');
  let pos = 0;
  if (delim > 0) {
    for (let j = 0; j < delim; j++) {
      const c = input.charCodeAt(j);
      if (c >= 0x80) return input;
      out.push(c);
    }
    pos = delim + 1;
  }
  const adapt = (delta: number, numPoints: number, first: boolean) => {
    let d = first ? Math.floor(delta / damp) : delta >> 1;
    d += Math.floor(d / numPoints);
    let k = 0;
    while (d > ((base - tMin) * tMax) >> 1) {
      d = Math.floor(d / (base - tMin));
      k += base;
    }
    return Math.floor(k + ((base - tMin + 1) * d) / (d + skew));
  };
  const len = input.length;
  while (pos < len) {
    const oldi = i;
    let w = 1;
    for (let k = base; ; k += base) {
      if (pos >= len) return input;
      const cp = input.charCodeAt(pos++);
      const digit =
        cp - 48 < 10
          ? cp - 22
          : cp - 65 < 26
            ? cp - 65
            : cp - 97 < 26
              ? cp - 97
              : base;
      if (digit >= base) return input;
      i += digit * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (digit < t) break;
      w *= base - t;
    }
    const nextLen = out.length + 1;
    bias = adapt(i - oldi, nextLen, oldi === 0);
    n += Math.floor(i / nextLen);
    i %= nextLen;
    if (n > 0x10ffff) return input;
    out.splice(i++, 0, n);
  }
  try {
    return String.fromCodePoint(...out);
  } catch {
    return input;
  }
}

export function decodeIdnHostname(host: string): string {
  if (!host || !host.toLowerCase().includes('xn--')) return host;
  return host
    .split('.')
    .map((label) =>
      label.toLowerCase().startsWith('xn--')
        ? decodePunycodeLabel(label.slice(4))
        : label,
    )
    .join('.');
}

export function formatHost(u?: string): string {
  if (!u) return '';
  try {
    return decodeIdnHostname(new URL(u).hostname.replace(/^www\./, '')) || u;
  } catch {
    return u;
  }
}

/**
 * Canonical per-site override key matching `content_agent.js`'s `resolveSiteOverrideKey`:
 * preserves `www.` and appends `:port` for local dev hosts or non-default HTTP(S) ports.
 */
export function resolveSiteOverrideKey(u?: string): string {
  const trimmed = String(u || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    const hn = parsed.hostname.toLowerCase();
    if (!hn || hn === 'fynexo.localhost') return '';
    const port = parsed.port || '';
    return port && (isLocalDevHost(hn) || (port !== '80' && port !== '443'))
      ? `${hn}:${port}`
      : hn;
  } catch {
    return '';
  }
}

export function formatDisplayAddress(u?: string): string {
  if (!u) return '';
  try {
    const parsed = new URL(u);
    const host = parsed.hostname;
    if (isLocalDevHost(host)) {
      const prefix = parsed.protocol === 'https:' ? 'https://' : '';
      const hostPort = parsed.port ? `${host}:${parsed.port}` : host;
      const tail =
        parsed.pathname === '/' && !parsed.search && !parsed.hash
          ? ''
          : `${parsed.pathname}${parsed.search}${parsed.hash}`;
      return `${prefix}${hostPort}${tail}`;
    }
    return decodeIdnHostname(host.replace(/^www\./, '')) || u;
  } catch {
    return u;
  }
}

export function formatBytes(n?: number): string {
  const v = Number(n) || 0;
  if (v <= 0) return '0 B';
  if (v < 1024) return `${v} B`;
  if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
  if (v < 1073741824) return `${(v / 1048576).toFixed(1)} MB`;
  return `${(v / 1073741824).toFixed(2)} GB`;
}

export function formatSpeed(bps?: number): string {
  const v = Number(bps) || 0;
  if (v <= 0) return '';
  return `${formatBytes(v)}/s`;
}

export function formatTimeAgo(tsSec?: number, zh = false): string {
  if (!tsSec || tsSec <= 0) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - tsSec);
  if (diff < 60) return translate(zh, 'common.ipc.just_now');
  if (diff < 3600) {
    const m = Math.floor(diff / 60);
    return translate(zh, 'common.ipc.m_ago', { v0: m });
  }
  if (diff < 86400) {
    const h = Math.floor(diff / 3600);
    return translate(zh, 'common.ipc.h_ago', { v0: h });
  }
  const d = new Date(tsSec * 1000);
  return d.toLocaleDateString(zh ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
}

export function evalSafeMathExpr(raw: string): { value: number; text: string } | null {
  const src = String(raw || '').trim().replace(/×/g, '*').replace(/÷/g, '/');
  if (!src || src.length > 80 || !/^[0-9+\-*/().%\s^,]+$/.test(src)) return null;
  if (!/[0-9]/.test(src) || !/[+\-*/%^]/.test(src.replace(/^\s*-/, ''))) return null;
  const toks = src.replace(/,/g, '').replace(/\*\*/g, '^').match(/\d+\.?\d*|\.\d+|[+\-*/%^()]/g);
  if (!toks || toks.join('').length < src.replace(/[\s,]/g, '').replace(/\*\*/g, '^').length) return null;
  let pos = 0;
  let guard = 0;
  const peek = () => toks[pos];
  const parseExpr = (): number => {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = toks[pos++];
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const parseTerm = (): number => {
    let v = parsePow();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = toks[pos++];
      const r = parsePow();
      v = op === '*' ? v * r : op === '/' ? v / r : v % r;
    }
    return v;
  };
  const parsePow = (): number => {
    const base = parseUnary();
    if (peek() === '^') {
      pos++;
      return Math.pow(base, parsePow());
    }
    return base;
  };
  const parseUnary = (): number => {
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
    if (!Number.isFinite(n)) throw new Error('num');
    return n;
  };
  try {
    const v = parseExpr();
    if (pos !== toks.length || !Number.isFinite(v)) return null;
    const rounded = Math.round(v * 1e10) / 1e10;
    return { value: rounded, text: rounded.toLocaleString('en-US', { maximumFractionDigits: 10 }) };
  } catch {
    return null;
  }
}

export function fillQueryTemplate(tpl: string | undefined, encodedQuery: string): string {
  const base = String(tpl || DEFAULT_ENGINES[0].url);
  if (base.includes('{query}')) return base.replace(/\{query\}/g, encodedQuery);
  if (base.includes('%s')) return base.replace(/%s/g, encodedQuery);
  return base + encodedQuery;
}

export function getEngines(config: AppConfig): SearchEngineItem[] {
  return Array.isArray(config.search_engines) && config.search_engines.length > 0
    ? config.search_engines
    : DEFAULT_ENGINES;
}

export function getBangs(config: AppConfig): BangItem[] {
  return Array.isArray(config.bangs) ? config.bangs : DEFAULT_BANGS;
}

export function currentEngineObj(config: AppConfig, engineId?: string): SearchEngineItem {
  const list = getEngines(config);
  const target = engineId || config.search_engine;
  return list.find((e) => e && e.id === target) || list[0] || DEFAULT_ENGINES[0];
}

export function resolveQuery(rawInput: string, config: AppConfig, engineId?: string): string {
  const raw = rawInput.trim();
  if (!raw) return '';
  if (/^fynexo:\/\//i.test(raw)) return raw;
  if (/^(settings|preferences|about:settings)$/i.test(raw)) return 'fynexo://settings';
  if (/^(history|fynexo:history|about:history)$/i.test(raw)) return 'fynexo://history';
  if (/^(bookmarks|fynexo:bookmarks|about:bookmarks)$/i.test(raw)) return 'fynexo://bookmarks';
  if (/^(downloads|fynexo:downloads|about:downloads)$/i.test(raw)) return 'fynexo://downloads';
  if (/^(notes|fynexo:notes|about:notes)$/i.test(raw)) return 'fynexo://notes';

  if (raw.startsWith('!')) {
    const sp = raw.indexOf(' ');
    const tok = (sp === -1 ? raw : raw.slice(0, sp)).toLowerCase();
    const rest = sp === -1 ? '' : raw.slice(sp + 1).trim();
    for (const b of getBangs(config)) {
      if (!b || !b.trigger) continue;
      const trig = (b.trigger.startsWith('!') ? b.trigger : `!${b.trigger}`).toLowerCase();
      if (trig === tok) {
        if (!rest) {
          try { return new URL(fillQueryTemplate(b.url, '')).origin; } catch { return fillQueryTemplate(b.url, ''); }
        }
        return fillQueryTemplate(b.url, encodeURIComponent(rest));
      }
    }
  }

  if (/^https?:\/\//i.test(raw)) {
    if (/^http:\/\//i.test(raw) && config.https_first !== false) {
      try {
        const u = new URL(raw);
        const h = (u.hostname || '').toLowerCase();
        const isLocal = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(h) || /\.(?:localhost|local|test)$/.test(h);
        if (!isLocal) {
          u.protocol = 'https:';
          return u.toString();
        }
      } catch {
        // ignore
      }
    }
    return raw;
  }
  if (/^:(\d{2,5})(?:[/?#].*)?$/.test(raw)) return `http://localhost${raw}`;
  if (/^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:localhost|local|test)|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?(?:[/?#].*)?$/i.test(raw)) {
    return `http://${raw}`;
  }
  if (/^[a-z0-9.-]+:\d{2,5}(?:[/?#].*)?$/i.test(raw)) return `http://${raw}`;
  if (raw.includes('.') && !raw.includes(' ')) return `https://${raw}`;
  const engObj = currentEngineObj(config, engineId);
  return fillQueryTemplate(engObj.url, encodeURIComponent(raw));
}

export function normalizeUrlKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}
