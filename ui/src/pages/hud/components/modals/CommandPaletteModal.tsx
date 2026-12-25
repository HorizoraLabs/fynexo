import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
   AppWindow,
   ArrowRightCircle,
   Bookmark,
   BookOpen,
   Camera,
   Columns2,
   Download,
   Film,
   Gauge,
   Globe,
   History,
   Layers,
   Minimize2,
   Moon,
   NotebookPen,
   Pin,
   Pipette,
   Plus,
   Repeat,
   RotateCw,
   Ruler,
   Search,
   Server,
   Settings,
   Smartphone,
   Terminal,
   Trash2,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import { hudIpc, useHud } from '../../HudContext';
import { HUD_Z } from '../../ui/shellMetrics';

export type PaletteScope =
   | 'all'
   | 'tabs'
   | 'bookmarks'
   | 'history'
   | 'commands';

const SCOPE_ORDER: PaletteScope[] = [
   'all',
   'tabs',
   'bookmarks',
   'history',
   'commands',
];

interface PaletteItem {
   key: string;
   group: 'navigate' | 'tabs' | 'bookmarks' | 'history' | 'commands' | 'chains';
   title: string;
   host?: string;
   meta?: string;
   shortcut?: string;
   url?: string;
   isActiveTab?: boolean;
   isLocalDev?: boolean;
   icon?: React.ReactNode;
   run: (openInNewTab?: boolean) => void;
}

function isLocalhostUrl(url: string): boolean {
   const lower = url.toLowerCase();
   return (
      lower.includes('://localhost') ||
      lower.includes('://127.0.0.1') ||
      lower.includes('://[::1]') ||
      lower.startsWith('localhost:')
   );
}

function looksLikeUrl(raw: string): boolean {
   const s = raw.trim();
   if (!s || /\s/.test(s)) return false;
   const lower = s.toLowerCase();
   if (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('fynexo://') ||
      lower.startsWith('localhost:') ||
      lower === 'localhost'
   ) {
      return true;
   }
   return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(s);
}

function formatHistoryTime(ts: number, zh: boolean): string {
   if (!ts) return '';
   const ms = ts > 1e12 ? ts : ts * 1000;
   const d = new Date(ms);
   if (Number.isNaN(d.getTime())) return '';
   const now = new Date();
   const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
   if (sameDay) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
   }
   return d.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
   });
}

export const CommandPaletteModal: React.FC<{
   mode: 'command_palette' | 'tab_search';
   onClose: () => void;
}> = ({ mode, onClose }) => {
   const {
      boot,
      config,
      styles,
      tabsState,
      zh,
      alwaysOnTop,
      setActiveModal,
      pickScreenColor,
   } = useHud();

   const [query, setQuery] = useState('');
   const [scope, setScope] = useState<PaletteScope>(
      mode === 'tab_search' ? 'tabs' : 'all',
   );
   const [selIdx, setSelIdx] = useState(0);
   const inputRef = useRef<HTMLInputElement | null>(null);
   const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

   useEffect(() => {
      setQuery('');
      setScope(mode === 'tab_search' ? 'tabs' : 'all');
      setSelIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
   }, [mode]);

   const keybinds = boot.keybinds ?? {};

   const items = useMemo<PaletteItem[]>(() => {
      const raw = query.trim();
      const q = raw.toLowerCase();
      const out: PaletteItem[] = [];

      const includeTabs = scope === 'all' || scope === 'tabs';
      const includeBookmarks = scope === 'all' || scope === 'bookmarks';
      const includeHistory = scope === 'all' || scope === 'history';
      const includeCommands = scope === 'all' || scope === 'commands';

      const tabLimit = scope === 'tabs' ? 30 : q ? 4 : 3;
      const bmLimit = scope === 'bookmarks' ? 30 : q ? 4 : 3;
      const histLimit = scope === 'history' ? 30 : q ? 4 : 2;
      const cmdLimit = scope === 'commands' ? 40 : q ? 6 : 4;

      // 0. Direct URL navigation when typing a URL
      if (raw && looksLikeUrl(raw) && scope === 'all') {
         out.push({
            key: `nav_url_${raw}`,
            group: 'navigate',
            title: raw,
            host: translate(zh, 'hud.palette.open_url_hint'),
            meta: translate(zh, 'hud.palette.open_url'),
            icon: <Globe className="size-4 shrink-0 text-(--fnx-accent)" />,
            run: (inNewTab) => {
               if (inNewTab) {
                  hudIpc({ type: 'NEW_TAB', url: raw });
               } else {
                  hudIpc({ type: 'NAVIGATE', url: raw });
               }
               onClose();
            },
         });
      }

      // 1. Open Tabs
      if (includeTabs) {
         let count = 0;
         tabsState.tabs.forEach((tab, idx) => {
            if (count >= tabLimit) return;
            const title = tab.title || formatHost(tab.url) || 'New Tab';
            if (
               !q ||
               title.toLowerCase().includes(q) ||
               tab.url.toLowerCase().includes(q)
            ) {
               const isCurrent = tab.id === tabsState.active_id;
               out.push({
                  key: `tab_${tab.id}`,
                  group: 'tabs',
                  title,
                  url: tab.url,
                  isActiveTab: isCurrent,
                  meta: isCurrent
                     ? translate(zh, 'hud.palette.current_tab')
                     : translate(zh, 'hud.palette.tab_number', {
                          v0: String(idx + 1),
                       }),
                  run: () => {
                     hudIpc({ type: 'SWITCH_TAB', id: tab.id });
                     onClose();
                  },
               });
               count += 1;
            }
         });
      }

      // 2. Bookmarks
      if (includeBookmarks) {
         let count = 0;
         for (const bm of boot.bookmarks ?? []) {
            if (count >= bmLimit) break;
            const title = bm.title || formatHost(bm.url) || bm.url;
            const folder = (bm.folder || '').trim();
            const tags = Array.isArray(bm.tags) ? bm.tags : [];
            const cleanQ = q.startsWith('#') ? q.slice(1) : q;
            const tagMatched =
               tags.length > 0 &&
               tags.some((t) => t.toLowerCase().includes(cleanQ));
            if (
               !q ||
               title.toLowerCase().includes(q) ||
               bm.url.toLowerCase().includes(q) ||
               folder.toLowerCase().includes(q) ||
               tagMatched
            ) {
               const local = isLocalhostUrl(bm.url);
               const tagMeta =
                  tags.length > 0
                     ? tags
                          .slice(0, 2)
                          .map((t) => `#${t}`)
                          .join(' ')
                     : '';
               out.push({
                  key: `bm_${bm.url}_${count}`,
                  group: 'bookmarks',
                  title,
                  host: formatHost(bm.url) || bm.url,
                  meta:
                     tagMeta ||
                     folder ||
                     translate(zh, 'hud.palette.scope_bookmarks'),
                  url: bm.url,
                  isLocalDev: local,
                  icon: local ? (
                     <Server className="size-4 shrink-0 text-[#34d399]" />
                  ) : (
                     <Bookmark className="size-4 shrink-0 text-(--fnx-muted)" />
                  ),
                  run: (inNewTab) => {
                     if (inNewTab) {
                        hudIpc({ type: 'NEW_TAB', url: bm.url });
                     } else {
                        hudIpc({ type: 'NAVIGATE', url: bm.url });
                     }
                     onClose();
                  },
               });
               count += 1;
            }
         }
      }

      // 3. Recent History
      if (includeHistory) {
         let count = 0;
         const seenUrls = new Set<string>();
         for (const h of boot.history ?? []) {
            if (count >= histLimit) break;
            if (!h.url || seenUrls.has(h.url)) continue;
            const title = h.title || formatHost(h.url) || h.url;
            if (
               !q ||
               title.toLowerCase().includes(q) ||
               h.url.toLowerCase().includes(q)
            ) {
               seenUrls.add(h.url);
               out.push({
                  key: `hist_${h.url}_${count}`,
                  group: 'history',
                  title,
                  host: formatHost(h.url) || h.url,
                  meta: formatHistoryTime(h.visited_at, zh),
                  url: h.url,
                  icon: (
                     <History className="size-4 shrink-0 text-(--fnx-muted)" />
                  ),
                  run: (inNewTab) => {
                     if (inNewTab) {
                        hudIpc({ type: 'NEW_TAB', url: h.url });
                     } else {
                        hudIpc({ type: 'NAVIGATE', url: h.url });
                     }
                     onClose();
                  },
               });
               count += 1;
            }
         }
      }

      // 4. Browser Commands
      if (includeCommands) {
         const cmds: Array<{
            k: string;
            zh: string;
            en: string;
            shortcut?: string;
            icon: React.ReactNode;
            opensModal?: boolean;
            run: () => void;
         }> = [
            {
               k: 'downloads',
               zh: '打开下载管理',
               en: 'Open Downloads',
               shortcut: 'Ctrl+J',
               icon: <Download className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'NEW_TAB', url: 'fynexo://downloads' }),
            },
            {
               k: 'settings',
               zh: '打开 Fynexo 设置',
               en: 'Open Fynexo Settings',
               shortcut: keybinds.preferences || 'Ctrl+,',
               icon: <Settings className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' }),
            },
            {
               k: 'bookmarks',
               zh: '打开书签管理',
               en: 'Open Bookmarks',
               shortcut: 'Ctrl+Shift+O',
               icon: <Bookmark className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' }),
            },
            {
               k: 'history',
               zh: '打开浏览历史',
               en: 'Open History',
               shortcut: 'Ctrl+H',
               icon: <History className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'NEW_TAB', url: 'fynexo://history' }),
            },
            {
               k: 'notes',
               zh: '打开笔记管理',
               en: 'Open Notes',
               icon: <NotebookPen className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'NEW_TAB', url: 'fynexo://notes' }),
            },
            {
               k: 'new_tab',
               zh: '新建标签页',
               en: 'New Tab',
               shortcut: keybinds.new_tab || 'Ctrl+T',
               icon: <Plus className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'NEW_TAB' }),
            },
            {
               k: 'bookmarks_bar',
               zh:
                  String(
                     styles.topbar?.bookmarks_bar || 'hidden',
                  ).toLowerCase() === 'hidden' ||
                  String(
                     styles.topbar?.bookmarks_bar || 'hidden',
                  ).toLowerCase() === 'never'
                     ? '显示书签栏'
                     : '隐藏书签栏',
               en:
                  String(
                     styles.topbar?.bookmarks_bar || 'hidden',
                  ).toLowerCase() === 'hidden' ||
                  String(
                     styles.topbar?.bookmarks_bar || 'hidden',
                  ).toLowerCase() === 'never'
                     ? 'Show Bookmarks Bar'
                     : 'Hide Bookmarks Bar',
               shortcut: 'Ctrl+Shift+B',
               icon: <Bookmark className="size-4 shrink-0" />,
               run: () => {
                  const cur = String(
                     styles.topbar?.bookmarks_bar || 'hidden',
                  ).toLowerCase();
                  hudIpc({
                     type: 'PATCH_HUD_PREFS',
                     bookmarks_bar:
                        cur === 'hidden' || cur === 'never'
                           ? 'always'
                           : 'hidden',
                  });
               },
            },
            {
               k: 'split',
               zh: '切换分屏视图',
               en: 'Toggle Split View',
               shortcut: 'Ctrl+\\',
               icon: <Columns2 className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'TOGGLE_SPLIT_VIEW' }),
            },
            {
               k: 'reader',
               zh: '切换阅读模式',
               en: 'Toggle Reader Mode',
               shortcut: keybinds.reader_mode || 'Alt+R',
               icon: <BookOpen className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'CONTENT_ACTION', action: 'toggle_reader' }),
            },
            {
               k: 'dark',
               zh: '切换智能强制暗黑',
               en: 'Toggle Smart Force Dark',
               shortcut: keybinds.force_dark || 'Alt+Shift+D',
               icon: <Moon className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({
                     type: 'PATCH_HUD_PREFS',
                     force_dark: !config.force_dark,
                  }),
            },
            {
               k: 'hardreload',
               zh: '硬刷新 / 忽略缓存',
               en: 'Hard Reload / Bypass Cache',
               shortcut: 'Ctrl+Shift+R',
               icon: <RotateCw className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'HARD_RELOAD', clear_site_data: false }),
            },
            {
               k: 'emptycache',
               zh: '清空本站缓存与 Service Worker 并硬刷新',
               en: 'Empty Cache, Service Workers & Hard Reload',
               icon: <Trash2 className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'HARD_RELOAD', clear_site_data: true }),
            },
            {
               k: 'responsive',
               zh: '切换响应式设计视图',
               en: 'Toggle Responsive Design Mode',
               shortcut: 'Ctrl+Shift+M',
               icon: <Smartphone className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE' }),
            },
            {
               k: 'screenshot',
               zh: '截取完整长图',
               en: 'Full-Page Screenshot',
               icon: <Camera className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' }),
            },
            {
               k: 'viewportshot',
               zh: '截取当前精准视口图片 (PNG)',
               en: 'Capture Exact Viewport Screenshot (PNG)',
               icon: <Camera className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'CAPTURE_VIEWPORT_SCREENSHOT' }),
            },
            {
               k: 'eyedropper',
               zh: '屏幕取色器 (复制 HEX / RGB)',
               en: 'Screen Color Picker / EyeDropper',
               icon: <Pipette className="size-4 shrink-0" />,
               run: () => pickScreenColor(),
            },
            {
               k: 'ruler',
               zh: '切换元素标尺与样式查看',
               en: 'Toggle Element Ruler & CSS Inspector',
               icon: <Ruler className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'toggle_dev_ruler',
                     payload: {},
                  }),
            },
            {
               k: 'trim',
               zh: '立即释放闲置内存',
               en: 'Flush Idle RAM',
               icon: <Gauge className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'FORCE_TRIM_MEMORY' }),
            },
            {
               k: 'installapp',
               zh: '将当前网页安装为独立桌面应用 (PWA)',
               en: 'Install Current Site as Standalone App (PWA)',
               icon: <AppWindow className="size-4 shrink-0" />,
               opensModal: true,
               run: () => setActiveModal('install_app'),
            },
            {
               k: 'webapps',
               zh: '管理已安装的网页应用 (Web Apps)',
               en: 'Manage Installed Web Apps',
               icon: <AppWindow className="size-4 shrink-0" />,
               opensModal: true,
               run: () => setActiveModal('web_apps'),
            },
            {
               k: 'pinwindow',
               zh: alwaysOnTop
                  ? '取消窗口置顶悬浮'
                  : '窗口置顶悬浮 (Always on Top)',
               en: alwaysOnTop
                  ? 'Unpin Window from Top'
                  : 'Pin Window Always on Top',
               icon: <Pin className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({
                     type: 'SET_WINDOW_ALWAYS_ON_TOP',
                     enabled: !alwaysOnTop,
                  }),
            },
            {
               k: 'tray',
               zh: '最小化到系统托盘后台运行',
               en: 'Minimize Window to System Tray',
               icon: <Minimize2 className="size-4 shrink-0" />,
               run: () => hudIpc({ type: 'MINIMIZE_TO_TRAY' }),
            },
            {
               k: 'videoframe',
               zh: '截取当前视频高清帧 (PNG)',
               en: 'Capture HTML5 Video Frame (PNG)',
               icon: <Film className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'video_capture_frame',
                     payload: {},
                  }),
            },
            {
               k: 'abloop',
               zh: '切换视频 A-B 区间复读循环',
               en: 'Cycle Video A-B Loop Point',
               icon: <Repeat className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'video_ab_loop',
                     payload: {},
                  }),
            },
            {
               k: 'container_work',
               zh: '新建「工作」多账号容器标签页',
               en: 'New Work Container Tab (Isolated Session)',
               icon: <Layers className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'NEW_CONTAINER_TAB', container: 'work' }),
            },
            {
               k: 'container_dev',
               zh: '新建「开发测试」多账号容器标签页',
               en: 'New Dev Container Tab (Isolated Session)',
               icon: <Layers className="size-4 shrink-0" />,
               run: () =>
                  hudIpc({ type: 'NEW_CONTAINER_TAB', container: 'dev' }),
            },
         ];

         let count = 0;
         for (const c of cmds) {
            if (count >= cmdLimit) break;
            const label = zh ? c.zh : c.en;
            if (
               !q ||
               label.toLowerCase().includes(q) ||
               c.en.toLowerCase().includes(q) ||
               c.k.includes(q)
            ) {
               out.push({
                  key: `cmd_${c.k}`,
                  group: 'commands',
                  title: label,
                  shortcut: c.shortcut,
                  icon: c.icon,
                  run: () => {
                     c.run();
                     if (!c.opensModal) onClose();
                  },
               });
               count += 1;
            }
         }

         for (const ch of config.command_chains ?? []) {
            if (!q || ch.name.toLowerCase().includes(q)) {
               out.push({
                  key: `chain_${ch.id}`,
                  group: 'chains',
                  title: ch.name,
                  host: (ch.steps ?? []).join(' → '),
                  icon: <Terminal className="size-4 shrink-0" />,
                  run: () => {
                     for (const step of ch.steps ?? []) {
                        hudIpc({ type: 'HUD_ACTION', action: step });
                     }
                     onClose();
                  },
               });
            }
         }
      }

      // 5. Fallback web search when query is non-empty and not already a URL action
      if (raw && !looksLikeUrl(raw) && scope === 'all') {
         out.push({
            key: `search_web_${raw}`,
            group: 'navigate',
            title: translate(zh, 'hud.palette.search_web_for', { v0: raw }),
            meta: translate(zh, 'hud.palette.web_search'),
            icon: <Search className="size-4 shrink-0 text-(--fnx-muted)" />,
            run: (inNewTab) => {
               if (inNewTab) {
                  hudIpc({ type: 'NEW_TAB', url: raw });
               } else {
                  hudIpc({ type: 'NAVIGATE', url: raw });
               }
               onClose();
            },
         });
      }

      return out;
   }, [
      query,
      scope,
      tabsState.tabs,
      tabsState.active_id,
      boot.bookmarks,
      boot.history,
      keybinds.preferences,
      keybinds.new_tab,
      keybinds.reader_mode,
      keybinds.force_dark,
      config.force_dark,
      config.command_chains,
      styles.topbar?.bookmarks_bar,
      zh,
      alwaysOnTop,
      onClose,
      setActiveModal,
      pickScreenColor,
   ]);

   useEffect(() => {
      setSelIdx((idx) =>
         items.length === 0 ? 0 : Math.min(idx, items.length - 1),
      );
   }, [items.length]);

   useEffect(() => {
      const el = rowRefs.current.get(selIdx);
      if (el) {
         el.scrollIntoView({ block: 'nearest' });
      }
   }, [selIdx]);

   // Group items in render order while preserving flat selection indices
   const sections = useMemo(() => {
      const result: Array<{
         group: PaletteItem['group'];
         label: string;
         entries: Array<{ item: PaletteItem; flatIndex: number }>;
      }> = [];
      const groupLabels: Record<PaletteItem['group'], string> = {
         navigate: translate(zh, 'hud.palette.group_navigate'),
         tabs: translate(zh, 'hud.palette.group_open_tabs'),
         bookmarks: translate(zh, 'hud.palette.group_bookmarks'),
         history: translate(zh, 'hud.palette.group_recent_history'),
         commands: translate(zh, 'hud.palette.group_browser_commands'),
         chains: translate(zh, 'hud.palette.group_command_chains'),
      };
      items.forEach((item, flatIndex) => {
         const last = result[result.length - 1];
         if (last && last.group === item.group) {
            last.entries.push({ item, flatIndex });
         } else {
            result.push({
               group: item.group,
               label: groupLabels[item.group],
               entries: [{ item, flatIndex }],
            });
         }
      });
      return result;
   }, [items, zh]);

   const scopeLabels: Record<PaletteScope, string> = {
      all: translate(zh, 'hud.palette.scope_all'),
      tabs: translate(zh, 'hud.palette.scope_tabs'),
      bookmarks: translate(zh, 'hud.palette.scope_bookmarks'),
      history: translate(zh, 'hud.palette.scope_history'),
      commands: translate(zh, 'hud.palette.scope_commands'),
   };

   return (
      <div
         data-hud-region="overlay"
         onMouseDown={(e) => e.stopPropagation()}
         style={{ zIndex: HUD_Z.modal }}
         className="fnx-anim-modal fixed top-[64px] left-1/2 w-[min(600px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[12px] border border-(--fnx-hairline-hover) bg-(--fnx-panel) shadow-[0_24px_64px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,255,255,0.03)]"
      >
         {/* Top Search Bar */}
         <div className="flex items-center gap-2.5 border-b border-(--fnx-hairline) bg-(--fnx-surface) px-3.5 py-3">
            <Search className="size-4 shrink-0 text-(--fnx-muted)" />
            <input
               ref={inputRef}
               type="text"
               value={query}
               onChange={(e) => {
                  setQuery(e.target.value);
                  setSelIdx(0);
               }}
               onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                     e.preventDefault();
                     onClose();
                  } else if (e.key === 'Tab') {
                     e.preventDefault();
                     const idx = SCOPE_ORDER.indexOf(scope);
                     const nextIdx = e.shiftKey
                        ? (idx - 1 + SCOPE_ORDER.length) % SCOPE_ORDER.length
                        : (idx + 1) % SCOPE_ORDER.length;
                     setScope(SCOPE_ORDER[nextIdx]);
                     setSelIdx(0);
                  } else if (e.key === 'ArrowDown') {
                     e.preventDefault();
                     if (items.length > 0) {
                        setSelIdx((i) => (i + 1) % items.length);
                     }
                  } else if (e.key === 'ArrowUp') {
                     e.preventDefault();
                     if (items.length > 0) {
                        setSelIdx((i) => (i - 1 + items.length) % items.length);
                     }
                  } else if (e.key === 'Enter' && items[selIdx]) {
                     e.preventDefault();
                     items[selIdx].run(e.ctrlKey || e.metaKey || e.shiftKey);
                  }
               }}
               placeholder={translate(zh, 'hud.palette.placeholder')}
               className="min-w-0 flex-1 bg-transparent text-[13.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none"
            />
            {query && (
               <button
                  type="button"
                  onClick={() => {
                     setQuery('');
                     setSelIdx(0);
                     inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
               >
                  <X className="size-3.5" />
               </button>
            )}
            <kbd className="inline-flex h-6 shrink-0 items-center rounded-md border border-(--fnx-hairline) bg-(--fnx-panel) px-2 font-mono text-[11px] text-(--fnx-muted)">
               Ctrl+K
            </kbd>
         </div>

         {/* Scope Filter Strip */}
         <div className="flex items-center gap-1 border-b border-(--fnx-hairline) bg-(--fnx-bg) px-3 py-2">
            {SCOPE_ORDER.map((s) => {
               const active = scope === s;
               return (
                  <button
                     key={s}
                     type="button"
                     onClick={() => {
                        setScope(s);
                        setSelIdx(0);
                        inputRef.current?.focus();
                     }}
                     className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        active
                           ? 'bg-(--fnx-accent) text-(--fnx-on-accent) shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                           : 'text-(--fnx-muted) hover:bg-(--fnx-panel) hover:text-(--fnx-fg)'
                     }`}
                  >
                     {scopeLabels[s]}
                  </button>
               );
            })}
         </div>

         {/* Grouped Results List */}
         <div className="max-h-[410px] overflow-y-auto px-2 py-2">
            {sections.length === 0 ? (
               <div className="py-10 text-center text-[12.5px] text-(--fnx-muted)">
                  {translate(zh, 'hud.overlays.no_matching_items')}
               </div>
            ) : (
               <div className="space-y-2.5">
                  {sections.map((sec) => (
                     <div key={`${sec.group}_${sec.entries[0]?.flatIndex}`}>
                        <div className="px-2.5 pt-0.5 pb-1 text-[11.5px] font-medium text-(--fnx-muted)">
                           {sec.label}
                        </div>
                        <div className="space-y-0.5">
                           {sec.entries.map(({ item, flatIndex }) => {
                              const selected = flatIndex === selIdx;
                              return (
                                 <button
                                    key={item.key}
                                    ref={(el) => {
                                       if (el) {
                                          rowRefs.current.set(flatIndex, el);
                                       } else {
                                          rowRefs.current.delete(flatIndex);
                                       }
                                    }}
                                    type="button"
                                    onClick={(e) =>
                                       item.run(
                                          e.ctrlKey || e.metaKey || e.shiftKey,
                                       )
                                    }
                                    onMouseEnter={() => setSelIdx(flatIndex)}
                                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                                       selected
                                          ? 'bg-(--fnx-elevated) text-(--fnx-fg) ring-1 ring-(--fnx-hairline-hover)'
                                          : 'text-(--fnx-secondary) hover:bg-(--fnx-elevated)/45'
                                    }`}
                                 >
                                    {/* Left Icon */}
                                    <span
                                       className={`flex size-4 shrink-0 items-center justify-center ${
                                          selected && item.group === 'commands'
                                             ? 'text-(--fnx-accent)'
                                             : 'text-(--fnx-muted)'
                                       }`}
                                    >
                                       {item.group === 'tabs' ? (
                                          selected ? (
                                             <ArrowRightCircle className="size-4 text-(--fnx-fg)" />
                                          ) : item.url ? (
                                             <SiteEmblem
                                                url={item.url}
                                                title={item.title}
                                                size="sm"
                                                className="size-4!"
                                             />
                                          ) : (
                                             <Globe className="size-4 text-(--fnx-muted)" />
                                          )
                                       ) : (
                                          item.icon
                                       )}
                                    </span>

                                    {/* Title + Inline Muted Host */}
                                    <div className="flex min-w-0 flex-1 items-baseline gap-2">
                                       <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                          {item.title}
                                       </span>
                                       {item.host && (
                                          <span className="max-w-[200px] shrink-0 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                                             {item.host}
                                          </span>
                                       )}
                                    </div>

                                    {/* Right Action / Metadata / Shortcut */}
                                    {item.group === 'tabs' && selected ? (
                                       <span className="shrink-0 rounded-md bg-(--fnx-accent) px-2 py-0.5 text-[11px] font-medium text-(--fnx-on-accent)">
                                          {item.isActiveTab
                                             ? translate(
                                                  zh,
                                                  'hud.palette.current_tab',
                                               )
                                             : translate(
                                                  zh,
                                                  'hud.palette.switch_tab',
                                               )}
                                       </span>
                                    ) : item.shortcut ? (
                                       <kbd className="inline-flex h-6 shrink-0 items-center rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) px-2 font-mono text-[11px] text-(--fnx-secondary)">
                                          {item.shortcut}
                                       </kbd>
                                    ) : item.meta ? (
                                       <span
                                          className={`shrink-0 font-mono text-[11.5px] tabular-nums ${
                                             selected &&
                                             item.group === 'navigate'
                                                ? 'rounded-md bg-(--fnx-accent) px-2 py-0.5 font-sans text-[11px] font-medium text-(--fnx-on-accent)'
                                                : 'text-(--fnx-muted)'
                                          }`}
                                       >
                                          {item.meta}
                                       </span>
                                    ) : null}
                                 </button>
                              );
                           })}
                        </div>
                     </div>
                  ))}
               </div>
            )}
         </div>

         {/* Keyboard Navigation Footer */}
         <div className="flex items-center justify-between border-t border-(--fnx-hairline) bg-(--fnx-bg) px-3.5 py-2 font-mono text-[11px] text-(--fnx-muted)">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
               <span>↑↓ {translate(zh, 'hud.palette.hint_navigate')}</span>
               <span>↵ {translate(zh, 'hud.palette.hint_open')}</span>
               <span>Tab {translate(zh, 'hud.palette.hint_switch_scope')}</span>
            </div>
            <span className="shrink-0">
               Esc {translate(zh, 'hud.palette.hint_close')}
            </span>
         </div>
      </div>
   );
};
