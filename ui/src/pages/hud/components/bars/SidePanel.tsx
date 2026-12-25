import React, {
   useCallback,
   useEffect,
   useLayoutEffect,
   useMemo,
   useRef,
   useState,
} from 'react';
import {
   ArrowLeftRight,
   Bookmark,
   BookOpen,
   Check,
   CheckSquare,
   ChevronDown,
   ChevronLeft,
   ChevronRight,
   Code2,
   Copy,
   ExternalLink,
   Eye,
   EyeOff,
   Globe,
   History,
   Link2,
   Monitor,
   NotebookPen,
   Pencil,
   Pin,
   PinOff,
   Plus,
   Quote,
   RotateCw,
   SlidersHorizontal,
   Smartphone,
   Trash2,
   Unlink,
   X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { TagChip } from '@/components/UiChips';
import { formatHost, formatTimeAgo } from '@/lib/ipc';
import { translate } from '@/lib/i18n';
import {
   deriveNoteTitle,
   formatCompactLinkPath,
   makeNoteId,
   noteExcerpt,
   parseNoteBlocks,
   toggleChecklistLineInText,
} from '@/lib/noteMarkdown';
import type { NoteItem } from '@/lib/types';
import { hudIpc, useHud } from '../../HudContext';
import { DropIndicator, HudSearchInput } from '../../ui/HudPrimitives';
import { HUD_Z, SHELL_METRICS } from '../../ui/shellMetrics';
import { ICON_CLASS, IconButton } from '../../ui/Button';
import {
   MenuDivider,
   MenuRow,
   PopoverFieldLabel,
   PopoverHeader,
   PopoverShell,
} from '../popovers/PopoverShared';

const LEGACY_GLOBAL_NOTES_KEY = 'fynexo_side_notes';
const LEGACY_SITE_NOTES_PREFIX = 'fynexo_side_note_site:';
const NOTES_MIGRATED_KEY = 'fynexo_notes_migrated_v1';
const PANEL_WIDTH_KEY = 'fynexo_side_panel_width';
const RAIL_WIDTH = SHELL_METRICS.sidePanelRailWidth;
const FRAME_GUTTER = SHELL_METRICS.sidePanelGutter;
const DEFAULT_DRAWER_WIDTH = SHELL_METRICS.sidePanelDefaultWidth;
const MIN_DRAWER_WIDTH = SHELL_METRICS.sidePanelMinWidth;
const MAX_DRAWER_WIDTH = SHELL_METRICS.sidePanelMaxWidth;

type SystemPanelId = 'notes' | 'reading' | 'bookmarks' | 'history';
const ALL_SYSTEM_PANEL_IDS: SystemPanelId[] = [
   'notes',
   'reading',
   'bookmarks',
   'history',
];

type RailCtxTarget =
   | { kind: 'system'; id: SystemPanelId }
   | { kind: 'web'; id: string; label: string; url: string }
   | { kind: 'empty' };

interface RailCtxMenuState {
   x: number;
   y: number;
   target: RailCtxTarget;
}

export function isSidePanelEnabled(raw?: string): boolean {
   const v = String(raw || 'on')
      .trim()
      .toLowerCase();
   return v !== 'off' && v !== 'disabled' && v !== 'none';
}

function readSavedDrawerWidth(): number {
   try {
      const raw = Number(localStorage.getItem(PANEL_WIDTH_KEY));
      if (
         Number.isFinite(raw) &&
         raw >= MIN_DRAWER_WIDTH &&
         raw <= MAX_DRAWER_WIDTH
      ) {
         return Math.round(raw);
      }
   } catch {
      // ignore
   }
   return DEFAULT_DRAWER_WIDTH;
}

function normalizeWebPanelUrl(raw: string): string {
   const s = raw.trim();
   if (!s) return '';
   if (/^https?:\/\//i.test(s)) return s;
   if (
      /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(s) ||
      /^localhost(:\d+)?(\/.*)?$/i.test(s)
   ) {
      return `https://${s}`;
   }
   return '';
}

export const SidePanel: React.FC<{
   topOffset: number;
   bottomOffset?: number;
   sideOffset?: number;
   onWidthChange?: (width: number) => void;
   frameActive?: boolean;
   chromeHidden?: boolean;
}> = ({
   topOffset,
   bottomOffset = 0,
   sideOffset = 0,
   onWidthChange,
   frameActive = false,
   chromeHidden = false,
}) => {
   const {
      boot,
      config,
      activeTab,
      zh,
      sideRailOpen,
      setSideRailOpen,
      sidePanelOpen,
      setSidePanelOpen,
      sidePanelTab,
      setSidePanelTab,
      requestLayoutSync,
      showToast,
      patchConfigOptimistic,
   } = useHud();

   const spEnabled = isSidePanelEnabled(config.side_panel_mode);
   const curUrl = activeTab?.url || '';
   const curHost = formatHost(curUrl);
   const curHostLower = curHost.toLowerCase();
   const isLinkablePage =
      Boolean(curHost) &&
      !curUrl.startsWith('fynexo://') &&
      !curUrl.startsWith('about:');

   const notes: NoteItem[] = boot.notes ?? [];
   const readingList = boot.reading_list ?? [];
   const bookmarks = boot.bookmarks ?? [];
   const history = boot.history ?? [];
   const webPanels = config.web_panels ?? [];

   // Ordered & customizable System buttons (above the divider)
   const systemPanelIds = useMemo<SystemPanelId[]>(() => {
      if (!Array.isArray(config.side_panel_items)) {
         return ALL_SYSTEM_PANEL_IDS;
      }
      const out: SystemPanelId[] = [];
      for (const raw of config.side_panel_items) {
         const k = String(raw || '')
            .trim()
            .toLowerCase() as SystemPanelId;
         if (ALL_SYSTEM_PANEL_IDS.includes(k) && !out.includes(k)) {
            out.push(k);
         }
      }
      return out;
   }, [config.side_panel_items]);

   const hiddenSystemPanelIds = useMemo<SystemPanelId[]>(
      () => ALL_SYSTEM_PANEL_IDS.filter((id) => !systemPanelIds.includes(id)),
      [systemPanelIds],
   );

   // Resizable drawer width state (persisted in localStorage)
   const [drawerWidth, setDrawerWidth] = useState<number>(() =>
      readSavedDrawerWidth(),
   );
   const [resizing, setResizing] = useState(false);
   const resizeStartRef = useRef<{ x: number; w: number } | null>(null);
   const drawerWidthRef = useRef(drawerWidth);
   drawerWidthRef.current = drawerWidth;

   // Rail vertical drag-to-reorder state (separate for system group and web group)
   const [dragRailItem, setDragRailItem] = useState<{
      group: 'system' | 'web';
      id: string;
   } | null>(null);
   const [railDropTarget, setRailDropTarget] = useState<{
      group: 'system' | 'web';
      id: string;
      edge: 'before' | 'after';
   } | null>(null);
   const railDraggedRef = useRef(false);
   const railDragCleanupRef = useRef<(() => void) | null>(null);
   const railContainerRef = useRef<HTMLDivElement | null>(null);

   // Right-click context menu + inline Add Web Panel dialog
   const [ctxMenu, setCtxMenu] = useState<RailCtxMenuState | null>(null);
   const [addWebOpen, setAddWebOpen] = useState(false);
   const [addWebLabel, setAddWebLabel] = useState('');
   const [addWebUrl, setAddWebUrl] = useState('');
   const [webMobileUa, setWebMobileUa] = useState(true);
   const webViewportRef = useRef<HTMLDivElement | null>(null);
   const sideAsideRef = useRef<HTMLElement | null>(null);

   // Multi-notes editor state
   const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
   const [notesListOpen, setNotesListOpen] = useState(false);
   const [noteSearch, setNoteSearch] = useState('');
   const [noteMode, setNoteMode] = useState<'edit' | 'preview'>('edit');
   const [draftTitle, setDraftTitle] = useState('');
   const [draftContent, setDraftContent] = useState('');
   const [draftSiteHost, setDraftSiteHost] = useState('');
   const [draftSiteUrl, setDraftSiteUrl] = useState('');
   const [draftTags, setDraftTags] = useState<string[]>([]);
   const [draftPinned, setDraftPinned] = useState(false);
   const [listFilter, setListFilter] = useState('');
   const [activeWebPanelUrl, setActiveWebPanelUrl] = useState<string>(
      () => config.web_panels?.[0]?.url || '',
   );

   const textareaRef = useRef<HTMLTextAreaElement | null>(null);
   const titleRef = useRef<HTMLInputElement | null>(null);
   const saveTimerRef = useRef<number | null>(null);
   const dirtyRef = useRef(false);
   const pendingCreatedIdRef = useRef<string | null>(null);
   const activeNoteIdRef = useRef<string | null>(activeNoteId);
   activeNoteIdRef.current = activeNoteId;

   const loadNoteIntoDraft = useCallback((note: NoteItem) => {
      setDraftTitle(note.title || '');
      setDraftContent(note.content || '');
      setDraftSiteHost(note.site_host || '');
      setDraftSiteUrl(note.site_url || '');
      setDraftTags(Array.isArray(note.tags) ? note.tags : []);
      setDraftPinned(Boolean(note.pinned));
      dirtyRef.current = false;
   }, []);

   // Close drawer/popups automatically if user disables side panel in Settings
   useEffect(() => {
      if (!spEnabled) {
         if (sidePanelOpen) setSidePanelOpen(false);
         setCtxMenu(null);
         setAddWebOpen(false);
      }
   }, [spEnabled, sidePanelOpen, setSidePanelOpen]);

   // Close context menu / add modal on Escape
   useEffect(() => {
      if (!ctxMenu && !addWebOpen) return;
      requestLayoutSync();
      const onKey = (e: KeyboardEvent) => {
         if (e.key === 'Escape') {
            setCtxMenu(null);
            setAddWebOpen(false);
         }
      };
      window.addEventListener('keydown', onKey);
      return () => {
         window.removeEventListener('keydown', onKey);
         requestLayoutSync();
      };
   }, [ctxMenu, addWebOpen, requestLayoutSync]);

   // One-time silent migration of legacy localStorage quick notes into Rust-backed multi-notes
   useEffect(() => {
      try {
         if (localStorage.getItem(NOTES_MIGRATED_KEY) === '1') return;
         const toMigrate: Array<{
            title: string;
            content: string;
            site_host: string;
            site_url: string;
         }> = [];
         const globalRaw = localStorage.getItem(LEGACY_GLOBAL_NOTES_KEY);
         if (globalRaw && globalRaw.trim()) {
            toMigrate.push({
               title: '',
               content: globalRaw,
               site_host: '',
               site_url: '',
            });
         }
         const siteKeys: string[] = [];
         for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(LEGACY_SITE_NOTES_PREFIX)) {
               siteKeys.push(k);
            }
         }
         for (const k of siteKeys) {
            const val = localStorage.getItem(k);
            const host = k.slice(LEGACY_SITE_NOTES_PREFIX.length).trim();
            if (val && val.trim() && host) {
               toMigrate.push({
                  title: '',
                  content: val,
                  site_host: host,
                  site_url: `https://${host}`,
               });
            }
         }
         for (const item of toMigrate) {
            hudIpc({
               type: 'UPSERT_NOTE',
               title: item.title,
               content: item.content,
               site_host: item.site_host,
               site_url: item.site_url,
               tags: [],
            });
         }
         localStorage.setItem(NOTES_MIGRATED_KEY, '1');
         if (globalRaw !== null)
            localStorage.removeItem(LEGACY_GLOBAL_NOTES_KEY);
         for (const k of siteKeys) localStorage.removeItem(k);
      } catch {
         // ignore storage restrictions
      }
   }, []);

   // Keep selected note synchronized with Rust-backed `boot.notes`
   useEffect(() => {
      if (dirtyRef.current) return;
      if (activeNoteId) {
         const existing = notes.find((n) => n.id === activeNoteId);
         if (existing) {
            if (pendingCreatedIdRef.current === activeNoteId) {
               pendingCreatedIdRef.current = null;
            }
            loadNoteIntoDraft(existing);
            return;
         }
         // Keep the newly created note active while waiting for Rust SyncConfig echo
         if (pendingCreatedIdRef.current === activeNoteId) {
            return;
         }
      }
      const hostMatch = curHostLower
         ? notes.find((n) => (n.site_host || '').toLowerCase() === curHostLower)
         : undefined;
      const pick = hostMatch || notes[0] || null;
      if (pick) {
         setActiveNoteId(pick.id);
         loadNoteIntoDraft(pick);
      } else {
         setActiveNoteId(null);
         setDraftTitle('');
         setDraftContent('');
         setDraftSiteHost('');
         setDraftSiteUrl('');
         setDraftTags([]);
         setDraftPinned(false);
      }
   }, [notes, activeNoteId, curHostLower, loadNoteIntoDraft]);

   useEffect(() => {
      requestLayoutSync();
   }, [
      drawerWidth,
      sideRailOpen,
      sidePanelOpen,
      spEnabled,
      chromeHidden,
      ctxMenu,
      addWebOpen,
      requestLayoutSync,
   ]);

   useEffect(() => {
      setListFilter('');
      setNotesListOpen(false);
   }, [sidePanelTab]);

   useEffect(() => {
      return () => {
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
         }
         railDragCleanupRef.current?.();
         railDragCleanupRef.current = null;
      };
   }, []);

   const persistNoteNow = useCallback(
      (payload: {
         id: string;
         title: string;
         content: string;
         site_host: string;
         site_url: string;
         tags: string[];
         pinned: boolean;
      }) => {
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
         }
         dirtyRef.current = false;
         hudIpc({
            type: 'UPSERT_NOTE',
            id: payload.id,
            title: payload.title,
            content: payload.content,
            site_host: payload.site_host,
            site_url: payload.site_url,
            tags: payload.tags,
            pinned: payload.pinned,
         });
      },
      [],
   );

   const scheduleSave = useCallback(
      (payload: {
         id: string;
         title: string;
         content: string;
         site_host: string;
         site_url: string;
         tags: string[];
         pinned: boolean;
      }) => {
         dirtyRef.current = true;
         if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
         }
         saveTimerRef.current = window.setTimeout(() => {
            persistNoteNow(payload);
         }, 320);
      },
      [persistNoteNow],
   );

   const flushDraft = useCallback(() => {
      if (!dirtyRef.current || !activeNoteIdRef.current) return;
      persistNoteNow({
         id: activeNoteIdRef.current,
         title: draftTitle,
         content: draftContent,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
   }, [
      draftTitle,
      draftContent,
      draftSiteHost,
      draftSiteUrl,
      draftTags,
      draftPinned,
      persistNoteNow,
   ]);

   const ensureNoteId = (): string => {
      if (activeNoteIdRef.current) return activeNoteIdRef.current;
      const fresh = makeNoteId();
      activeNoteIdRef.current = fresh;
      setActiveNoteId(fresh);
      return fresh;
   };

   const handleCreateNewNote = (linkCurrentSite = false) => {
      flushDraft();
      const id = makeNoteId();
      const host = linkCurrentSite && isLinkablePage ? curHostLower : '';
      const url = linkCurrentSite && isLinkablePage ? curUrl : '';
      pendingCreatedIdRef.current = id;
      activeNoteIdRef.current = id;
      setActiveNoteId(id);
      setDraftTitle('');
      setDraftContent('');
      setDraftSiteHost(host);
      setDraftSiteUrl(url);
      setDraftTags([]);
      setDraftPinned(false);
      setNotesListOpen(false);
      setNoteMode('edit');
      persistNoteNow({
         id,
         title: '',
         content: '',
         site_host: host,
         site_url: url,
         tags: [],
         pinned: false,
      });
      requestAnimationFrame(() => titleRef.current?.focus());
   };

   const handleSelectNote = (note: NoteItem) => {
      flushDraft();
      pendingCreatedIdRef.current = null;
      activeNoteIdRef.current = note.id;
      setActiveNoteId(note.id);
      loadNoteIntoDraft(note);
      setNotesListOpen(false);
   };

   const handleDeleteNote = (id: string) => {
      if (saveTimerRef.current !== null) {
         window.clearTimeout(saveTimerRef.current);
         saveTimerRef.current = null;
      }
      if (activeNoteIdRef.current === id) {
         dirtyRef.current = false;
         activeNoteIdRef.current = null;
         setActiveNoteId(null);
      }
      hudIpc({ type: 'DELETE_NOTE', id });
   };

   const handleTogglePinActive = () => {
      const id = ensureNoteId();
      const next = !draftPinned;
      setDraftPinned(next);
      persistNoteNow({
         id,
         title: draftTitle,
         content: draftContent,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: next,
      });
   };

   const handleToggleLinkCurrentSite = () => {
      if (!isLinkablePage) return;
      const id = ensureNoteId();
      const linkedToCurrent =
         draftSiteHost.toLowerCase() === curHostLower && Boolean(curHostLower);
      const nextHost = linkedToCurrent ? '' : curHostLower;
      const nextUrl = linkedToCurrent ? '' : curUrl;
      setDraftSiteHost(nextHost);
      setDraftSiteUrl(nextUrl);
      persistNoteNow({
         id,
         title: draftTitle,
         content: draftContent,
         site_host: nextHost,
         site_url: nextUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
   };

   const toggleChecklistLine = (lineIdx: number) => {
      const id = ensureNoteId();
      const next = toggleChecklistLineInText(draftContent, lineIdx);
      setDraftContent(next);
      persistNoteNow({
         id,
         title: draftTitle,
         content: next,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
   };

   const insertSnippet = (snippet: string) => {
      const id = ensureNoteId();
      setNoteMode('edit');
      const prefix =
         draftContent.length > 0 && !draftContent.endsWith('\n') ? '\n' : '';
      const next = `${draftContent}${prefix}${snippet}`;
      setDraftContent(next);
      scheduleSave({
         id,
         title: draftTitle,
         content: next,
         site_host: draftSiteHost,
         site_url: draftSiteUrl,
         tags: draftTags,
         pinned: draftPinned,
      });
      requestAnimationFrame(() => {
         const ta = textareaRef.current;
         if (ta) {
            ta.focus();
            ta.setSelectionRange(next.length, next.length);
         }
      });
   };

   // Persist helpers for SidePanel customization
   const updateSystemItems = (next: SystemPanelId[]) => {
      patchConfigOptimistic({ side_panel_items: next });
      hudIpc({ type: 'PATCH_HUD_PREFS', side_panel_items: next });
   };

   const updateWebPanels = (
      next: Array<{ id: string; label: string; url: string }>,
   ) => {
      patchConfigOptimistic({ web_panels: next });
      hudIpc({ type: 'PATCH_HUD_PREFS', web_panels: next });
   };

   const removeSystemItem = (id: SystemPanelId) => {
      const next = systemPanelIds.filter((x) => x !== id);
      updateSystemItems(next);
      if (sidePanelOpen && sidePanelTab === id) {
         setSidePanelOpen(false);
      }
   };

   const addSystemItem = (id: SystemPanelId) => {
      if (systemPanelIds.includes(id)) return;
      updateSystemItems([...systemPanelIds, id]);
   };

   const removeWebPanel = (id: string) => {
      const removed = webPanels.find((w) => w.id === id);
      const next = webPanels.filter((w) => w.id !== id);
      updateWebPanels(next);
      if (
         sidePanelOpen &&
         sidePanelTab === 'web' &&
         removed &&
         (activeWebPanelUrl || webPanels[0]?.url) === removed.url
      ) {
         if (next.length > 0) {
            setActiveWebPanelUrl(next[0].url);
         } else {
            setSidePanelOpen(false);
         }
      }
   };

   const addWebPanel = (rawLabel: string, rawUrl: string, openAfter = true) => {
      const normalized = normalizeWebPanelUrl(rawUrl);
      if (!normalized) {
         showToast(translate(zh, 'hud.side.invalid_web_url'));
         return false;
      }
      const label = rawLabel.trim() || formatHost(normalized) || normalized;
      const existing = webPanels.find(
         (w) => w.url.toLowerCase() === normalized.toLowerCase(),
      );
      if (existing) {
         if (openAfter) {
            setActiveWebPanelUrl(existing.url);
            setSidePanelTab('web');
            setSidePanelOpen(true);
         }
         return true;
      }
      const newItem = {
         id: `wp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
         label: label.slice(0, 60),
         url: normalized,
      };
      updateWebPanels([...webPanels, newItem]);
      if (openAfter) {
         setActiveWebPanelUrl(newItem.url);
         setSidePanelTab('web');
         setSidePanelOpen(true);
      }
      showToast(
         translate(zh, 'hud.side.web_panel_added', { v0: newItem.label }),
      );
      return true;
   };

   const openAddWebModal = (prefillCurrent = false) => {
      setCtxMenu(null);
      if (prefillCurrent && isLinkablePage) {
         setAddWebLabel((activeTab?.title || curHost).slice(0, 40));
         setAddWebUrl(curUrl);
      } else {
         setAddWebLabel('');
         setAddWebUrl('');
      }
      setAddWebOpen(true);
   };

   // Vertical drag-to-reorder for Rail buttons (within System group or Web group)
   const startRailItemDrag = (
      group: 'system' | 'web',
      id: string,
      e: React.PointerEvent<HTMLElement>,
   ) => {
      if (e.button !== 0) return;
      const groupSize =
         group === 'system' ? systemPanelIds.length : webPanels.length;
      if (groupSize < 2) return;
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;
      let latestTarget: {
         group: 'system' | 'web';
         id: string;
         edge: 'before' | 'after';
      } | null = null;

      const computeDrop = (clientY: number) => {
         const container = railContainerRef.current;
         if (!container) return null;
         const nodes = Array.from(
            container.querySelectorAll<HTMLElement>(
               `[data-rail-group="${group}"]`,
            ),
         );
         if (nodes.length === 0) return null;
         let best: {
            id: string;
            edge: 'before' | 'after';
            dist: number;
         } | null = null;
         for (const node of nodes) {
            const nid = node.dataset.railId;
            if (!nid) continue;
            const rect = node.getBoundingClientRect();
            const mid = rect.top + rect.height / 2;
            const dist = Math.abs(clientY - mid);
            const edge: 'before' | 'after' = clientY < mid ? 'before' : 'after';
            if (!best || dist < best.dist) {
               best = { id: nid, edge, dist };
            }
         }
         if (!best || best.id === id) return null;
         return { group, id: best.id, edge: best.edge };
      };

      const onMove = (ev: PointerEvent) => {
         if (!moved) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
               return;
            }
            moved = true;
            railDraggedRef.current = true;
            setCtxMenu(null);
            setDragRailItem({ group, id });
         }
         latestTarget = computeDrop(ev.clientY);
         setRailDropTarget(latestTarget);
      };

      const finish = (commit: boolean) => {
         window.removeEventListener('pointermove', onMove);
         window.removeEventListener('pointerup', onUp);
         window.removeEventListener('pointercancel', onCancel);
         railDragCleanupRef.current = null;
         setDragRailItem(null);
         setRailDropTarget(null);
         if (commit && moved && latestTarget) {
            if (group === 'system') {
               const filtered = systemPanelIds.filter((x) => x !== id);
               const idx = filtered.indexOf(latestTarget.id as SystemPanelId);
               if (idx >= 0) {
                  const insertAt =
                     latestTarget.edge === 'after' ? idx + 1 : idx;
                  filtered.splice(insertAt, 0, id as SystemPanelId);
                  if (filtered.join(',') !== systemPanelIds.join(',')) {
                     updateSystemItems(filtered);
                  }
               }
            } else {
               const dragged = webPanels.find((w) => w.id === id);
               if (dragged) {
                  const filtered = webPanels.filter((w) => w.id !== id);
                  const idx = filtered.findIndex(
                     (w) => w.id === latestTarget!.id,
                  );
                  if (idx >= 0) {
                     const insertAt =
                        latestTarget.edge === 'after' ? idx + 1 : idx;
                     filtered.splice(insertAt, 0, dragged);
                     if (
                        filtered.map((w) => w.id).join(',') !==
                        webPanels.map((w) => w.id).join(',')
                     ) {
                        updateWebPanels(filtered);
                     }
                  }
               }
            }
         }
         if (moved) {
            window.setTimeout(() => {
               railDraggedRef.current = false;
            }, 0);
         }
      };

      const onUp = () => finish(true);
      const onCancel = () => finish(false);

      railDragCleanupRef.current?.();
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      railDragCleanupRef.current = () => finish(false);
   };

   const parsedBlocks = useMemo(
      () => parseNoteBlocks(draftContent),
      [draftContent],
   );

   const sortedFilteredNotes = useMemo(() => {
      const q = noteSearch.trim().toLowerCase();
      const cleanQ = q.startsWith('#') ? q.slice(1) : q;
      const list = notes.filter((n) => {
         if (!q) return true;
         return (
            String(n.title || '')
               .toLowerCase()
               .includes(q) ||
            String(n.content || '')
               .toLowerCase()
               .includes(q) ||
            String(n.site_host || '')
               .toLowerCase()
               .includes(q) ||
            (Array.isArray(n.tags) &&
               n.tags.some((t) => t.toLowerCase().includes(cleanQ)))
         );
      });
      return [...list].sort((a, b) => {
         const aCur =
            curHostLower && (a.site_host || '').toLowerCase() === curHostLower
               ? 1
               : 0;
         const bCur =
            curHostLower && (b.site_host || '').toLowerCase() === curHostLower
               ? 1
               : 0;
         if (aCur !== bCur) return bCur - aCur;
         const pa = a.pinned ? 1 : 0;
         const pb = b.pinned ? 1 : 0;
         if (pa !== pb) return pb - pa;
         return (b.updated_at || 0) - (a.updated_at || 0);
      });
   }, [notes, noteSearch, curHostLower]);

   const filteredBookmarks = useMemo(() => {
      const q = listFilter.trim().toLowerCase();
      if (!q) return bookmarks;
      const cleanQ = q.startsWith('#') ? q.slice(1) : q;
      return bookmarks.filter(
         (bm) =>
            (bm.title || '').toLowerCase().includes(q) ||
            (bm.url || '').toLowerCase().includes(q) ||
            (bm.folder || '').toLowerCase().includes(q) ||
            (Array.isArray(bm.tags) &&
               bm.tags.some((t) => t.toLowerCase().includes(cleanQ))),
      );
   }, [bookmarks, listFilter]);

   const filteredHistory = useMemo(() => {
      const q = listFilter.trim().toLowerCase();
      const base = history.slice(0, 60);
      if (!q) return base;
      return base.filter(
         (h) =>
            (h.title || '').toLowerCase().includes(q) ||
            (h.url || '').toLowerCase().includes(q),
      );
   }, [history, listFilter]);

   // Mode gating:
   // - Off: completely disabled
   // - On: 44px vertical icon rail is visible by default (unless hidden via Alt+S or fullscreen/zen chromeHidden)
   const showRail =
      spEnabled && sideRailOpen && (!chromeHidden || sidePanelOpen);
   const showDrawer = sidePanelOpen && showRail;
   const maxAllowedDrawer = Math.min(
      MAX_DRAWER_WIDTH,
      Math.max(
         MIN_DRAWER_WIDTH,
         Math.floor((window.innerWidth || 1280) * 0.55) - RAIL_WIDTH,
      ),
   );
   const effectiveDrawerWidth = Math.min(
      Math.max(drawerWidth, MIN_DRAWER_WIDTH),
      maxAllowedDrawer,
   );
   const drawerGutter = showDrawer && frameActive ? FRAME_GUTTER : 0;
   const totalWidth = showRail
      ? (showDrawer ? effectiveDrawerWidth + drawerGutter : 0) + RAIL_WIDTH
      : 0;

   useLayoutEffect(() => {
      onWidthChange?.(totalWidth);
   }, [totalWidth, onWidthChange]);

   const activeWebPanelObj =
      webPanels.find(
         (wp) => wp.url === (activeWebPanelUrl || webPanels[0]?.url),
      ) || webPanels[0];
   const webPanelVisible =
      showDrawer && sidePanelTab === 'web' && Boolean(activeWebPanelObj?.url);

   const syncNativeSideWeb = useCallback(
      (opts?: { reload?: boolean; nav?: 'back' | 'forward' | '' }) => {
         if (!webPanelVisible || !activeWebPanelObj?.url) {
            hudIpc({
               type: 'SYNC_SIDE_WEB_PANEL',
               open: false,
               url: '',
               rect: { x: 0, y: 0, w: 0, h: 0 },
               mobile_ua: webMobileUa,
            });
            return;
         }
         const el = webViewportRef.current;
         if (!el) return;
         const r = el.getBoundingClientRect();
         if (r.width < 40 || r.height < 40) return;
         hudIpc({
            type: 'SYNC_SIDE_WEB_PANEL',
            open: true,
            url: activeWebPanelObj.url,
            rect: {
               x: r.left,
               y: r.top,
               w: r.width,
               h: r.height,
            },
            mobile_ua: webMobileUa,
            reload: Boolean(opts?.reload),
            nav: opts?.nav || '',
         });
      },
      [webPanelVisible, activeWebPanelObj?.url, webMobileUa],
   );

   useEffect(() => {
      syncNativeSideWeb();
      if (!webPanelVisible) return;
      const el = webViewportRef.current;
      const asideEl = sideAsideRef.current;
      const onWinResize = () => syncNativeSideWeb();
      window.addEventListener('resize', onWinResize);
      let ro: ResizeObserver | null = null;
      if (el || asideEl) {
         ro = new ResizeObserver(() => syncNativeSideWeb());
         if (el) ro.observe(el);
         if (asideEl) ro.observe(asideEl);
      }
      const raf = requestAnimationFrame(() => syncNativeSideWeb());
      const t1 = window.setTimeout(() => syncNativeSideWeb(), 60);
      const t2 = window.setTimeout(() => syncNativeSideWeb(), 200);
      return () => {
         cancelAnimationFrame(raf);
         window.clearTimeout(t1);
         window.clearTimeout(t2);
         window.removeEventListener('resize', onWinResize);
         ro?.disconnect();
      };
   }, [
      webPanelVisible,
      syncNativeSideWeb,
      drawerWidth,
      topOffset,
      bottomOffset,
      sideOffset,
      config.side_panel_side,
      frameActive,
   ]);

   useEffect(() => {
      return () => {
         hudIpc({
            type: 'SYNC_SIDE_WEB_PANEL',
            open: false,
            url: '',
            rect: { x: 0, y: 0, w: 0, h: 0 },
            mobile_ua: true,
         });
      };
   }, []);

   if (!showRail) return null;

   const isLeft =
      String(config.side_panel_side || 'left').toLowerCase() === 'left';

   const systemMetaMap: Record<
      SystemPanelId,
      {
         id: SystemPanelId;
         icon: React.ReactNode;
         label: string;
         fullPageUrl: string;
         fullPageTitle: string;
         badge?: number;
      }
   > = {
      notes: {
         id: 'notes',
         icon: <NotebookPen className={ICON_CLASS} />,
         label: translate(zh, 'hud.side.notes'),
         fullPageUrl: activeNoteId
            ? `fynexo://notes#${activeNoteId}`
            : 'fynexo://notes',
         fullPageTitle: translate(zh, 'hud.side.open_full_notes'),
      },
      reading: {
         id: 'reading',
         icon: <BookOpen className={ICON_CLASS} />,
         label: translate(zh, 'hud.side.reading'),
         fullPageUrl: 'fynexo://bookmarks#reading',
         fullPageTitle: translate(zh, 'hud.side.open_full_reading'),
         badge: readingList.filter((r) => !r.read).length || undefined,
      },
      bookmarks: {
         id: 'bookmarks',
         icon: <Bookmark className={ICON_CLASS} />,
         label: translate(zh, 'hud.side.bookmarks'),
         fullPageUrl: 'fynexo://bookmarks',
         fullPageTitle: translate(zh, 'hud.side.open_full_bookmarks'),
      },
      history: {
         id: 'history',
         icon: <History className={ICON_CLASS} />,
         label: translate(zh, 'hud.side.history'),
         fullPageUrl: 'fynexo://history',
         fullPageTitle: translate(zh, 'hud.side.open_full_history'),
      },
   };

   const activeWebPanel =
      webPanels.find(
         (wp) => wp.url === (activeWebPanelUrl || webPanels[0]?.url),
      ) || webPanels[0];

   const activeCoreMeta =
      sidePanelTab !== 'web'
         ? systemMetaMap[sidePanelTab]
         : systemMetaMap.notes;
   const headerTitle =
      sidePanelTab === 'web' && activeWebPanel
         ? activeWebPanel.label
         : activeCoreMeta.label;
   const headerFullPageUrl =
      sidePanelTab === 'web' ? activeWebPanel?.url : activeCoreMeta.fullPageUrl;
   const headerFullPageTitle =
      sidePanelTab === 'web'
         ? translate(zh, 'hud.side.open_page')
         : activeCoreMeta.fullPageTitle;

   const sidePanelShortcut = boot.keybinds?.toggle_side_panel || 'Alt+S';

   const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      resizeStartRef.current = { x: e.clientX, w: effectiveDrawerWidth };
      setResizing(true);
   };

   const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const start = resizeStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const raw = isLeft ? start.w + dx : start.w - dx;
      const clamped = Math.round(
         Math.min(Math.max(raw, MIN_DRAWER_WIDTH), maxAllowedDrawer),
      );
      if (clamped !== drawerWidthRef.current) {
         drawerWidthRef.current = clamped;
         setDrawerWidth(clamped);
         requestLayoutSync();
      }
   };

   const handleResizePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!resizeStartRef.current) return;
      resizeStartRef.current = null;
      setResizing(false);
      try {
         if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
         }
      } catch {
         // ignore
      }
      try {
         localStorage.setItem(PANEL_WIDTH_KEY, String(drawerWidthRef.current));
      } catch {
         // ignore
      }
      requestLayoutSync();
   };

   const handleResetWidth = () => {
      setDrawerWidth(DEFAULT_DRAWER_WIDTH);
      try {
         localStorage.setItem(PANEL_WIDTH_KEY, String(DEFAULT_DRAWER_WIDTH));
      } catch {
         // ignore
      }
      requestLayoutSync();
   };

   const handleRailSectionClick = (id: SystemPanelId) => {
      if (railDraggedRef.current) return;
      setCtxMenu(null);
      flushDraft();
      if (sidePanelOpen && sidePanelTab === id) {
         setSidePanelOpen(false);
      } else {
         setSidePanelTab(id);
         setSidePanelOpen(true);
      }
   };

   const handleRailWebPanelClick = (url: string) => {
      if (railDraggedRef.current) return;
      setCtxMenu(null);
      flushDraft();
      if (
         sidePanelOpen &&
         sidePanelTab === 'web' &&
         (activeWebPanelUrl || webPanels[0]?.url) === url
      ) {
         setSidePanelOpen(false);
      } else {
         setActiveWebPanelUrl(url);
         setSidePanelTab('web');
         setSidePanelOpen(true);
      }
   };

   const openRailContextMenu = (e: React.MouseEvent, target: RailCtxTarget) => {
      e.preventDefault();
      e.stopPropagation();
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const menuW = 224;
      const menuH = 290;
      const x = isLeft
         ? Math.min(
              Math.max(e.clientX + 6, sideOffset + RAIL_WIDTH + 4),
              vw - menuW - 8,
           )
         : Math.max(
              8,
              Math.min(
                 e.clientX - menuW - 6,
                 vw - sideOffset - RAIL_WIDTH - menuW - 4,
              ),
           );
      const y = Math.min(Math.max(e.clientY, topOffset + 4), vh - menuH - 8);
      setCtxMenu({ x, y, target });
   };

   const activeNoteDisplayTitle = deriveNoteTitle(
      draftTitle,
      draftContent,
      translate(zh, 'hud.side.untitled_note'),
   );
   const isLinkedToCurrentHost =
      Boolean(curHostLower) && draftSiteHost.toLowerCase() === curHostLower;
   const currentPageAlreadyPinned =
      isLinkablePage &&
      webPanels.some((w) => w.url.toLowerCase() === curUrl.toLowerCase());

   const railEl = (
      <div
         ref={railContainerRef}
         data-fnx="side-panel-rail"
         onContextMenu={(e) => openRailContextMenu(e, { kind: 'empty' })}
         style={{ width: `${RAIL_WIDTH}px` }}
         className={`flex shrink-0 flex-col items-center bg-(--fnx-bg) select-none ${
            showDrawer && !frameActive
               ? isLeft
                  ? 'border-r border-(--fnx-hairline)'
                  : 'border-l border-(--fnx-hairline)'
               : ''
         }`}
      >
         {/* Top Section: System Panel Buttons (drag vertically to reorder, right-click to remove/add) */}
         <div className="flex flex-col items-center gap-1">
            {systemPanelIds.map((id) => {
               const sec = systemMetaMap[id];
               const active = showDrawer && sidePanelTab === sec.id;
               const isDragged =
                  dragRailItem?.group === 'system' &&
                  dragRailItem.id === sec.id;
               const dropBefore =
                  railDropTarget?.group === 'system' &&
                  railDropTarget.id === sec.id &&
                  railDropTarget.edge === 'before';
               const dropAfter =
                  railDropTarget?.group === 'system' &&
                  railDropTarget.id === sec.id &&
                  railDropTarget.edge === 'after';
               return (
                  <div
                     key={sec.id}
                     data-rail-group="system"
                     data-rail-id={sec.id}
                     onPointerDown={(e) =>
                        startRailItemDrag('system', sec.id, e)
                     }
                     className={`relative flex items-center justify-center touch-none transition-transform ${
                        isDragged ? 'scale-95 opacity-45' : ''
                     }`}
                  >
                     {dropBefore && <DropIndicator axis="y" edge="before" />}
                     <IconButton
                        active={active}
                        onClick={() => handleRailSectionClick(sec.id)}
                        onContextMenu={(e) =>
                           openRailContextMenu(e, {
                              kind: 'system',
                              id: sec.id,
                           })
                        }
                        title={sec.label}
                        aria-pressed={active}
                     >
                        {sec.icon}
                        {sec.badge !== undefined &&
                           sec.badge > 0 &&
                           !active && (
                              <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-(--fnx-accent)" />
                           )}
                     </IconButton>
                     {dropAfter && <DropIndicator axis="y" edge="after" />}
                  </div>
               );
            })}
         </div>

         {/* Always-visible Divider: System Buttons Above · User Web Panels Below */}
         <div className="my-2 h-px w-4 shrink-0 bg-(--fnx-hairline-hover)" />

         {/* Bottom Section: User-Pinned Web Panels (drag vertically to reorder, + to add) */}
         <div className="flex flex-1 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none]">
            {webPanels.map((wp) => {
               const active =
                  showDrawer &&
                  sidePanelTab === 'web' &&
                  (activeWebPanelUrl || webPanels[0]?.url) === wp.url;
               const isDragged =
                  dragRailItem?.group === 'web' && dragRailItem.id === wp.id;
               const dropBefore =
                  railDropTarget?.group === 'web' &&
                  railDropTarget.id === wp.id &&
                  railDropTarget.edge === 'before';
               const dropAfter =
                  railDropTarget?.group === 'web' &&
                  railDropTarget.id === wp.id &&
                  railDropTarget.edge === 'after';
               return (
                  <div
                     key={wp.id}
                     data-rail-group="web"
                     data-rail-id={wp.id}
                     onPointerDown={(e) => startRailItemDrag('web', wp.id, e)}
                     className={`relative flex shrink-0 items-center justify-center touch-none transition-transform ${
                        isDragged ? 'scale-95 opacity-45' : ''
                     }`}
                  >
                     {dropBefore && <DropIndicator axis="y" edge="before" />}
                     <IconButton
                        active={active}
                        onClick={() => handleRailWebPanelClick(wp.url)}
                        onContextMenu={(e) =>
                           openRailContextMenu(e, {
                              kind: 'web',
                              id: wp.id,
                              label: wp.label,
                              url: wp.url,
                           })
                        }
                        title={wp.label}
                        aria-pressed={active}
                        className={active ? '' : 'opacity-85 hover:opacity-100'}
                     >
                        <SiteEmblem
                           url={wp.url}
                           title={wp.label}
                           size="sm"
                           bare
                        />
                     </IconButton>
                     {dropAfter && <DropIndicator axis="y" edge="after" />}
                  </div>
               );
            })}

            {/* Quick "+" button to add a user Web Panel */}
            <IconButton
               onClick={() => openAddWebModal(isLinkablePage)}
               onContextMenu={(e) => openRailContextMenu(e, { kind: 'empty' })}
               title={translate(zh, 'hud.side.add_web_panel')}
            >
               <Plus className={ICON_CLASS} />
            </IconButton>
         </div>

         {/* Bottom Utility Anchor (Side Panel Settings) */}
         <div className="mt-auto flex shrink-0 flex-col items-center gap-1 pt-2">
            <IconButton
               onClick={() => {
                  flushDraft();
                  hudIpc({
                     type: 'NEW_TAB',
                     url: 'fynexo://settings#appearance',
                  });
               }}
               title={translate(zh, 'hud.side.panel_settings')}
            >
               <SlidersHorizontal className={ICON_CLASS} />
            </IconButton>
         </div>
      </div>
   );

   const drawerEl = showDrawer ? (
      <div
         data-fnx="side-panel-drawer-wrap"
         style={{ width: `${effectiveDrawerWidth + drawerGutter}px` }}
         className={`relative flex shrink-0 flex-col bg-(--fnx-bg) ${
            frameActive ? (isLeft ? 'pr-[6px]' : 'pl-[6px]') : ''
         }`}
      >
         {/* Free-Width Drag Resize Handle inside the clean chrome gutter */}
         <div
            role="separator"
            aria-orientation="vertical"
            title={translate(zh, 'hud.side.resize_hint')}
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerEnd}
            onPointerCancel={handleResizePointerEnd}
            onDoubleClick={handleResetWidth}
            className={`group/sash absolute top-2 bottom-2 z-40 flex w-[6px] cursor-col-resize touch-none items-center justify-center ${
               isLeft ? 'right-0' : 'left-0'
            }`}
         >
            <div
               className={`w-[2px] rounded-full transition-all ${
                  resizing
                     ? 'h-full bg-(--fnx-accent)'
                     : 'h-12 bg-transparent group-hover/sash:h-20 group-hover/sash:bg-(--fnx-accent)/80'
               }`}
            />
         </div>

         {/* Framed Drawer Card (matches the exact rounded border of viewport-frame) */}
         <div
            data-fnx="side-panel-drawer"
            style={
               frameActive
                  ? { borderRadius: `${SHELL_METRICS.frameRadius}px` }
                  : undefined
            }
            className={`flex min-w-0 flex-1 flex-col overflow-hidden ${
               frameActive
                  ? 'border border-(--fnx-border) bg-(--fnx-surface)'
                  : `bg-(--fnx-bg) ${
                       isLeft
                          ? 'border-r border-(--fnx-border)'
                          : 'border-l border-(--fnx-border)'
                    }`
            }`}
         >
            {/* Clean Section Header */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
               <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-(--fnx-fg)">
                     {headerTitle}
                  </span>
               </div>
               <div className="flex shrink-0 items-center gap-0.5">
                  {sidePanelTab === 'web' && activeWebPanel && (
                     <>
                        <IconButton
                           size="sm"
                           muted
                           onClick={() => syncNativeSideWeb({ nav: 'back' })}
                           title={zh ? '后退' : 'Back'}
                        >
                           <ChevronLeft className="size-2.5" />
                        </IconButton>
                        <IconButton
                           size="sm"
                           muted
                           onClick={() => syncNativeSideWeb({ nav: 'forward' })}
                           title={zh ? '前进' : 'Forward'}
                        >
                           <ChevronRight className="size-2.5" />
                        </IconButton>
                        <IconButton
                           size="sm"
                           muted
                           onClick={() => syncNativeSideWeb({ reload: true })}
                           title={translate(zh, 'hud.nav.reload_ctrl_r')}
                        >
                           <RotateCw className="size-2.5" />
                        </IconButton>
                        <IconButton
                           size="sm"
                           muted
                           onClick={() => setWebMobileUa((v) => !v)}
                           title={
                              webMobileUa
                                 ? zh
                                    ? '当前：手机版网页（点击切桌面版）'
                                    : 'Mobile site (click for Desktop)'
                                 : zh
                                   ? '当前：桌面版网页（点击切手机版）'
                                   : 'Desktop site (click for Mobile)'
                           }
                        >
                           {webMobileUa ? (
                              <Smartphone className="size-2.5" />
                           ) : (
                              <Monitor className="size-2.5" />
                           )}
                        </IconButton>
                     </>
                  )}
                  {headerFullPageUrl && (
                     <IconButton
                        size="sm"
                        muted
                        onClick={() => {
                           flushDraft();
                           hudIpc({
                              type: 'NEW_TAB',
                              url: headerFullPageUrl,
                           });
                        }}
                        title={headerFullPageTitle}
                     >
                        <ExternalLink className="size-2.5" />
                     </IconButton>
                  )}
                  <IconButton
                     size="sm"
                     muted
                     onClick={() => {
                        flushDraft();
                        setSidePanelOpen(false);
                     }}
                     title={translate(zh, 'hud.tab.close')}
                  >
                     <X className="size-2.5" />
                  </IconButton>
               </div>
            </div>

            {/* Drawer Content Body */}
            <div className="flex flex-1 flex-col overflow-hidden">
               {sidePanelTab === 'notes' && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                     {/* Multi-Note Selector + New Note Bar */}
                     <div className="flex items-center gap-1 border-y border-(--fnx-hairline) bg-(--fnx-panel)/50 px-2.5 py-1.5">
                        <button
                           type="button"
                           onClick={() => {
                              flushDraft();
                              setNotesListOpen((v) => !v);
                           }}
                           className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2 text-left text-[12px] font-medium text-(--fnx-fg) transition-colors hover:bg-(--fnx-hover)"
                        >
                           {draftPinned && (
                              <Pin className="size-3 shrink-0 text-(--fnx-accent)" />
                           )}
                           <span className="min-w-0 flex-1 truncate">
                              {notesListOpen
                                 ? translate(zh, 'hud.side.all_notes')
                                 : activeNoteDisplayTitle}
                           </span>
                           <span className="shrink-0 rounded bg-(--fnx-bg) px-1 py-px font-mono text-[10px] tabular-nums text-(--fnx-muted)">
                              {notes.length}
                           </span>
                           <ChevronDown
                              className={`size-3 shrink-0 text-(--fnx-muted) transition-transform ${
                                 notesListOpen ? 'rotate-180' : ''
                              }`}
                           />
                        </button>
                        <button
                           type="button"
                           onClick={() => handleCreateNewNote(false)}
                           title={translate(zh, 'hud.side.new_note')}
                           className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) transition-colors hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                        >
                           <Plus className="size-3.5" />
                        </button>
                        {!notesListOpen && (
                           <>
                              <button
                                 type="button"
                                 onClick={handleTogglePinActive}
                                 title={translate(
                                    zh,
                                    draftPinned
                                       ? 'hud.side.unpin_note'
                                       : 'hud.side.pin_note',
                                 )}
                                 className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
                                    draftPinned
                                       ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                       : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                                 }`}
                              >
                                 {draftPinned ? (
                                    <PinOff className="size-3.5" />
                                 ) : (
                                    <Pin className="size-3.5" />
                                 )}
                              </button>
                              <button
                                 type="button"
                                 onClick={() =>
                                    setNoteMode((m) =>
                                       m === 'edit' ? 'preview' : 'edit',
                                    )
                                 }
                                 title={translate(
                                    zh,
                                    noteMode === 'edit'
                                       ? 'hud.side.preview_markdown'
                                       : 'hud.side.edit_markdown',
                                 )}
                                 className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
                                    noteMode === 'preview'
                                       ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                       : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                                 }`}
                              >
                                 {noteMode === 'edit' ? (
                                    <Eye className="size-3.5" />
                                 ) : (
                                    <Pencil className="size-3.5" />
                                 )}
                              </button>
                           </>
                        )}
                     </div>

                     {notesListOpen ? (
                        /* Multi-Note Switcher List */
                        <div className="flex flex-1 flex-col overflow-hidden">
                           <div className="px-3 pt-2.5 pb-2">
                              <HudSearchInput
                                 value={noteSearch}
                                 onChange={setNoteSearch}
                                 placeholder={translate(
                                    zh,
                                    'hud.side.filter_notes',
                                 )}
                              />
                           </div>

                           <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-2.5">
                              {sortedFilteredNotes.length === 0 ? (
                                 <div className="rounded-lg border border-dashed border-(--fnx-hairline) py-8 text-center text-[12px] text-(--fnx-muted)">
                                    {translate(zh, 'hud.side.no_notes_yet')}
                                 </div>
                              ) : (
                                 sortedFilteredNotes.map((n) => {
                                    const selected = n.id === activeNoteId;
                                    const sameSite =
                                       Boolean(curHostLower) &&
                                       (n.site_host || '').toLowerCase() ===
                                          curHostLower;
                                    return (
                                       <div
                                          key={n.id}
                                          onClick={() => handleSelectNote(n)}
                                          role="button"
                                          tabIndex={0}
                                          onKeyDown={(e) => {
                                             if (
                                                e.key === 'Enter' ||
                                                e.key === ' '
                                             ) {
                                                e.preventDefault();
                                                handleSelectNote(n);
                                             }
                                          }}
                                          className={`group flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 transition-colors ${
                                             selected
                                                ? 'border-(--fnx-accent)/55 bg-(--fnx-panel)'
                                                : 'border-(--fnx-hairline) bg-(--fnx-panel)/55 hover:border-(--fnx-hairline-hover) hover:bg-(--fnx-panel)'
                                          }`}
                                       >
                                          <div className="min-w-0 flex-1 space-y-0.5">
                                             <div className="flex items-center gap-1.5">
                                                {n.pinned && (
                                                   <Pin className="size-3 shrink-0 text-(--fnx-accent)" />
                                                )}
                                                <span className="truncate text-[12px] font-semibold text-(--fnx-fg)">
                                                   {deriveNoteTitle(
                                                      n.title,
                                                      n.content,
                                                      translate(
                                                         zh,
                                                         'hud.side.untitled_note',
                                                      ),
                                                   )}
                                                </span>
                                                {sameSite && (
                                                   <span className="shrink-0 rounded bg-(--fnx-accent-bg) px-1 py-px font-mono text-[9.5px] text-(--fnx-accent-text)">
                                                      {translate(
                                                         zh,
                                                         'hud.side.this_site',
                                                      )}
                                                   </span>
                                                )}
                                             </div>
                                             {n.content && (
                                                <div className="truncate text-[11px] text-(--fnx-secondary)">
                                                   {noteExcerpt(n.content, 72)}
                                                </div>
                                             )}
                                             <div className="flex items-center gap-1.5 font-mono text-[10px] text-(--fnx-muted)">
                                                {n.site_host && (
                                                   <span className="truncate">
                                                      {n.site_host}
                                                   </span>
                                                )}
                                                {n.updated_at ? (
                                                   <span className="ml-auto shrink-0">
                                                      {formatTimeAgo(
                                                         n.updated_at,
                                                         zh,
                                                      )}
                                                   </span>
                                                ) : null}
                                             </div>
                                          </div>
                                          <button
                                             type="button"
                                             onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteNote(n.id);
                                             }}
                                             title={translate(
                                                zh,
                                                'hud.side.delete_note',
                                             )}
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#ef4444]/12 hover:text-[#f87171]"
                                          >
                                             <Trash2 className="size-3.5" />
                                          </button>
                                       </div>
                                    );
                                 })
                              )}
                           </div>

                           <div className="flex items-center gap-1.5 border-t border-(--fnx-hairline) px-3 py-2">
                              <button
                                 type="button"
                                 onClick={() =>
                                    handleCreateNewNote(isLinkablePage)
                                 }
                                 className="flex h-7.5 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-(--fnx-accent) px-2.5 text-[11.5px] font-semibold text-(--fnx-on-accent) transition-opacity hover:opacity-90"
                              >
                                 <Plus className="size-3.5" />
                                 <span>
                                    {translate(zh, 'hud.side.new_note')}
                                 </span>
                              </button>
                              <button
                                 type="button"
                                 onClick={() =>
                                    hudIpc({
                                       type: 'NEW_TAB',
                                       url: 'fynexo://notes',
                                    })
                                 }
                                 className="flex h-7.5 cursor-pointer items-center gap-1 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel) px-2.5 text-[11.5px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                              >
                                 <span>
                                    {translate(zh, 'hud.side.open_page')}
                                 </span>
                                 <ExternalLink className="size-3" />
                              </button>
                           </div>
                        </div>
                     ) : (
                        /* Active Note Editor / Preview */
                        <>
                           {/* Page-Link Context Row */}
                           <div className="flex items-center justify-between gap-2 border-b border-(--fnx-hairline) bg-(--fnx-panel)/30 px-3 py-1.5">
                              <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-(--fnx-muted)">
                                 <Link2 className="size-3 shrink-0 text-(--fnx-muted)" />
                                 {draftSiteHost ? (
                                    <button
                                       type="button"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'NAVIGATE',
                                             url:
                                                draftSiteUrl ||
                                                `https://${draftSiteHost}`,
                                          })
                                       }
                                       title={
                                          draftSiteUrl ||
                                          `https://${draftSiteHost}`
                                       }
                                       className="truncate cursor-pointer text-(--fnx-secondary) hover:text-(--fnx-fg)"
                                    >
                                       {formatCompactLinkPath(
                                          draftSiteUrl ||
                                             `https://${draftSiteHost}`,
                                       )}
                                    </button>
                                 ) : (
                                    <span className="truncate">
                                       {translate(
                                          zh,
                                          'hud.side.global_scratchpad',
                                       )}
                                    </span>
                                 )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                 {draftSiteHost && !isLinkedToCurrentHost && (
                                    <button
                                       type="button"
                                       onClick={() => {
                                          const id = ensureNoteId();
                                          setDraftSiteHost('');
                                          setDraftSiteUrl('');
                                          persistNoteNow({
                                             id,
                                             title: draftTitle,
                                             content: draftContent,
                                             site_host: '',
                                             site_url: '',
                                             tags: draftTags,
                                             pinned: draftPinned,
                                          });
                                       }}
                                       title={translate(
                                          zh,
                                          'hud.side.unlink_site',
                                       )}
                                       className="flex size-5.5 cursor-pointer items-center justify-center rounded-md text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                    >
                                       <Unlink className="size-3" />
                                    </button>
                                 )}
                                 {isLinkablePage && (
                                    <button
                                       type="button"
                                       onClick={handleToggleLinkCurrentSite}
                                       title={translate(
                                          zh,
                                          isLinkedToCurrentHost
                                             ? 'hud.side.unlink_site'
                                             : 'hud.side.link_note_to_site',
                                       )}
                                       className={`inline-flex h-5.5 cursor-pointer items-center rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                                          isLinkedToCurrentHost
                                             ? 'bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                             : 'text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
                                       }`}
                                    >
                                       {isLinkedToCurrentHost
                                          ? translate(zh, 'hud.side.linked')
                                          : translate(zh, 'hud.side.link_site')}
                                    </button>
                                 )}
                              </div>
                           </div>

                           {/* Title Input */}
                           <div className="border-b border-(--fnx-hairline)/60 px-3.5 py-2">
                              <input
                                 ref={titleRef}
                                 type="text"
                                 value={draftTitle}
                                 onChange={(e) => {
                                    const next = e.target.value;
                                    const id = ensureNoteId();
                                    setDraftTitle(next);
                                    scheduleSave({
                                       id,
                                       title: next,
                                       content: draftContent,
                                       site_host: draftSiteHost,
                                       site_url: draftSiteUrl,
                                       tags: draftTags,
                                       pinned: draftPinned,
                                    });
                                 }}
                                 onBlur={flushDraft}
                                 placeholder={translate(
                                    zh,
                                    'hud.side.note_title_placeholder',
                                 )}
                                 className="w-full bg-transparent text-[13.5px] font-semibold tracking-[-0.01em] text-(--fnx-fg) placeholder:text-(--fnx-muted)/75 outline-none"
                              />
                           </div>

                           {/* Editor or Structured Obsidian Preview */}
                           {noteMode === 'edit' ? (
                              <textarea
                                 ref={textareaRef}
                                 value={draftContent}
                                 onChange={(e) => {
                                    const next = e.target.value;
                                    const id = ensureNoteId();
                                    setDraftContent(next);
                                    scheduleSave({
                                       id,
                                       title: draftTitle,
                                       content: next,
                                       site_host: draftSiteHost,
                                       site_url: draftSiteUrl,
                                       tags: draftTags,
                                       pinned: draftPinned,
                                    });
                                 }}
                                 onBlur={flushDraft}
                                 placeholder={translate(
                                    zh,
                                    'hud.side.jot_down_quick_notes_saved_locally',
                                 )}
                                 className="flex-1 resize-none bg-transparent px-3.5 py-3 text-[13px] leading-relaxed text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none select-text"
                              />
                           ) : (
                              <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3 select-text">
                                 {parsedBlocks.length === 0 ? (
                                    <div className="py-8 text-center text-[12px] text-(--fnx-muted)">
                                       {translate(
                                          zh,
                                          'hud.side.empty_note_preview',
                                       )}
                                    </div>
                                 ) : (
                                    parsedBlocks.map((blk, bIdx) => {
                                       if (blk.kind === 'heading') {
                                          return (
                                             <div
                                                key={`h_${bIdx}`}
                                                className={`font-semibold tracking-[-0.015em] text-(--fnx-fg) ${
                                                   blk.level === 1
                                                      ? 'text-[16px]'
                                                      : blk.level === 2
                                                        ? 'text-[14px]'
                                                        : 'text-[13px]'
                                                }`}
                                             >
                                                {blk.text}
                                             </div>
                                          );
                                       }
                                       if (blk.kind === 'quote') {
                                          return (
                                             <blockquote
                                                key={`q_${bIdx}`}
                                                className="border-l-2 border-(--fnx-accent) py-0.5 pl-3 text-[12.5px] leading-relaxed text-(--fnx-secondary)"
                                             >
                                                {blk.lines.join('\n')}
                                             </blockquote>
                                          );
                                       }
                                       if (blk.kind === 'code') {
                                          return (
                                             <pre
                                                key={`c_${bIdx}`}
                                                className="overflow-x-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel) p-2.5 font-mono text-[11.5px] leading-relaxed text-(--fnx-fg)"
                                             >
                                                <code>{blk.code}</code>
                                             </pre>
                                          );
                                       }
                                       if (blk.kind === 'check') {
                                          return (
                                             <button
                                                key={`chk_${blk.lineIdx}`}
                                                type="button"
                                                onClick={() =>
                                                   toggleChecklistLine(
                                                      blk.lineIdx,
                                                   )
                                                }
                                                className="flex w-full cursor-pointer items-start gap-2 text-left text-[12.5px] leading-snug"
                                             >
                                                <span
                                                   className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors ${
                                                      blk.checked
                                                         ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                                         : 'border-(--fnx-hairline-hover) bg-(--fnx-panel)'
                                                   }`}
                                                >
                                                   {blk.checked && (
                                                      <Check className="size-2.5 stroke-[3]" />
                                                   )}
                                                </span>
                                                <span
                                                   className={
                                                      blk.checked
                                                         ? 'text-(--fnx-muted) line-through'
                                                         : 'font-medium text-(--fnx-fg)'
                                                   }
                                                >
                                                   {blk.text}
                                                </span>
                                             </button>
                                          );
                                       }
                                       if (blk.kind === 'bullet') {
                                          return (
                                             <div
                                                key={`b_${bIdx}`}
                                                className="flex items-start gap-2 text-[12.5px] leading-relaxed text-(--fnx-secondary)"
                                             >
                                                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-(--fnx-muted)" />
                                                <span>{blk.text}</span>
                                             </div>
                                          );
                                       }
                                       return (
                                          <p
                                             key={`p_${bIdx}`}
                                             className="text-[12.5px] leading-relaxed text-(--fnx-secondary)"
                                          >
                                             {blk.text}
                                          </p>
                                       );
                                    })
                                 )}
                              </div>
                           )}

                           {/* Compact Bottom Format & Action Bar */}
                           <div className="flex items-center justify-between gap-1 border-t border-(--fnx-hairline) px-2.5 py-1.5">
                              <div className="flex items-center gap-0.5">
                                 <IconButton
                                    size="sm"
                                    muted
                                    onClick={() => insertSnippet('> ')}
                                    title={translate(
                                       zh,
                                       'hud.side.insert_quote',
                                    )}
                                 >
                                    <Quote className="size-3.5" />
                                 </IconButton>
                                 <IconButton
                                    size="sm"
                                    muted
                                    onClick={() => insertSnippet('```\n\n```')}
                                    title={translate(
                                       zh,
                                       'hud.side.insert_code',
                                    )}
                                 >
                                    <Code2 className="size-3.5" />
                                 </IconButton>
                                 <IconButton
                                    size="sm"
                                    muted
                                    onClick={() => insertSnippet('- [ ] ')}
                                    title={translate(
                                       zh,
                                       'hud.side.insert_checklist',
                                    )}
                                 >
                                    <CheckSquare className="size-3.5" />
                                 </IconButton>
                              </div>
                              <div className="flex items-center gap-1">
                                 {draftContent.length > 0 && (
                                    <span className="font-mono text-[10.5px] tabular-nums text-(--fnx-muted)">
                                       {draftContent.length}
                                    </span>
                                 )}
                                 <IconButton
                                    size="sm"
                                    muted
                                    disabled={!draftContent.trim()}
                                    onClick={() => {
                                       navigator.clipboard
                                          ?.writeText(draftContent)
                                          .catch(() => {});
                                       showToast(
                                          translate(zh, 'hud.side.copied_note'),
                                       );
                                    }}
                                    title={translate(zh, 'hud.side.copy_note')}
                                 >
                                    <Copy className="size-3.5" />
                                 </IconButton>
                                 {activeNoteId && (
                                    <IconButton
                                       size="sm"
                                       danger
                                       onClick={() =>
                                          handleDeleteNote(activeNoteId)
                                       }
                                       title={translate(
                                          zh,
                                          'hud.side.delete_note',
                                       )}
                                    >
                                       <Trash2 className="size-3.5" />
                                    </IconButton>
                                 )}
                              </div>
                           </div>
                        </>
                     )}
                  </div>
               )}

               {sidePanelTab === 'reading' && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                     <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3">
                        {isLinkablePage && (
                           <button
                              type="button"
                              onClick={() => {
                                 hudIpc({
                                    type: 'ADD_READING_LIST',
                                    title: activeTab?.title || curUrl,
                                    url: curUrl,
                                 });
                                 showToast(
                                    translate(
                                       zh,
                                       'hud.side.added_to_reading_list',
                                    ),
                                 );
                              }}
                              className="flex h-8 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-(--fnx-accent) px-3 text-[12px] font-semibold text-(--fnx-on-accent) transition-opacity hover:opacity-90"
                           >
                              <Plus className="size-3.5" />
                              <span>
                                 {translate(zh, 'hud.side.add_current_page')}
                              </span>
                           </button>
                        )}
                        {readingList.length === 0 ? (
                           <div className="rounded-lg border border-dashed border-(--fnx-hairline) py-8 text-center text-[12px] text-(--fnx-muted)">
                              {translate(zh, 'hud.side.reading_list_is_empty')}
                           </div>
                        ) : (
                           <div className="space-y-1.5">
                              {readingList.map((item) => (
                                 <div
                                    key={item.id}
                                    className="group flex items-start gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel)/75 p-2.5 transition-colors hover:border-(--fnx-hairline-hover)"
                                 >
                                    <button
                                       type="button"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'TOGGLE_READING_LIST_READ',
                                             id: item.id,
                                          })
                                       }
                                       className={`mt-0.5 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors ${
                                          item.read
                                             ? 'border-(--fnx-accent) bg-(--fnx-accent) text-(--fnx-on-accent)'
                                             : 'border-(--fnx-hairline-hover) bg-(--fnx-bg)'
                                       }`}
                                    >
                                       {item.read && (
                                          <Check className="size-2.5 stroke-[3]" />
                                       )}
                                    </button>
                                    <button
                                       type="button"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'NAVIGATE',
                                             url: item.url,
                                          })
                                       }
                                       className="min-w-0 flex-1 cursor-pointer text-left"
                                    >
                                       <div
                                          className={`truncate text-[12px] font-medium ${
                                             item.read
                                                ? 'text-(--fnx-muted) line-through'
                                                : 'text-(--fnx-fg)'
                                          }`}
                                       >
                                          {item.title || formatHost(item.url)}
                                       </div>
                                       <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                          {formatHost(item.url) || item.url}
                                       </div>
                                    </button>
                                    <button
                                       type="button"
                                       onClick={() =>
                                          hudIpc({
                                             type: 'REMOVE_READING_LIST',
                                             id: item.id,
                                          })
                                       }
                                       className="cursor-pointer rounded p-1 text-(--fnx-muted) opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#ef4444]/12 hover:text-[#f87171]"
                                    >
                                       <Trash2 className="size-3.5" />
                                    </button>
                                 </div>
                              ))}
                           </div>
                        )}
                     </div>
                     <div className="border-t border-(--fnx-hairline) px-3 py-2">
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: 'fynexo://bookmarks#reading',
                              })
                           }
                           className="flex h-7.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel)/75 text-[11.5px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                        >
                           <span>
                              {translate(zh, 'hud.side.open_full_reading')}
                           </span>
                           <ExternalLink className="size-3" />
                        </button>
                     </div>
                  </div>
               )}

               {sidePanelTab === 'bookmarks' && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                     <div className="px-3 pb-2">
                        <HudSearchInput
                           value={listFilter}
                           onChange={setListFilter}
                           placeholder={translate(
                              zh,
                              'hud.side.filter_bookmarks',
                           )}
                        />
                     </div>
                     <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
                        {filteredBookmarks.map((bm) => (
                           <button
                              key={`${bm.url}_${bm.title}`}
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'NAVIGATE', url: bm.url })
                              }
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-(--fnx-hover)"
                           >
                              <SiteEmblem
                                 url={bm.url}
                                 title={bm.title}
                                 size="sm"
                                 bare
                              />
                              <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-1.5">
                                    <span className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                       {bm.title || formatHost(bm.url)}
                                    </span>
                                    {Array.isArray(bm.tags) &&
                                       bm.tags
                                          .slice(0, 1)
                                          .map((tag) => (
                                             <TagChip
                                                key={tag}
                                                tag={tag}
                                                size="xs"
                                             />
                                          ))}
                                 </div>
                                 <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                    {bm.folder
                                       ? `${bm.folder} · ${formatHost(bm.url)}`
                                       : formatHost(bm.url) || bm.url}
                                 </div>
                              </div>
                           </button>
                        ))}
                     </div>
                     <div className="border-t border-(--fnx-hairline) px-3 py-2">
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: 'fynexo://bookmarks',
                              })
                           }
                           className="flex h-7.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel)/75 text-[11.5px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                        >
                           <span>
                              {translate(zh, 'hud.side.open_full_bookmarks')}
                           </span>
                           <ExternalLink className="size-3" />
                        </button>
                     </div>
                  </div>
               )}

               {sidePanelTab === 'history' && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                     <div className="px-3 pb-2">
                        <HudSearchInput
                           value={listFilter}
                           onChange={setListFilter}
                           placeholder={translate(
                              zh,
                              'hud.side.filter_history',
                           )}
                        />
                     </div>
                     <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
                        {filteredHistory.map((h) => (
                           <button
                              key={`${h.url}_${h.visited_at}`}
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'NAVIGATE', url: h.url })
                              }
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-(--fnx-hover)"
                           >
                              <SiteEmblem
                                 url={h.url}
                                 title={h.title}
                                 size="sm"
                                 bare
                              />
                              <div className="min-w-0 flex-1">
                                 <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                    {h.title || formatHost(h.url)}
                                 </div>
                                 <div className="truncate font-mono text-[10.5px] text-(--fnx-muted)">
                                    {formatHost(h.url) || h.url}
                                 </div>
                              </div>
                           </button>
                        ))}
                     </div>
                     <div className="border-t border-(--fnx-hairline) px-3 py-2">
                        <button
                           type="button"
                           onClick={() =>
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: 'fynexo://history',
                              })
                           }
                           className="flex h-7.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-(--fnx-hairline) bg-(--fnx-panel)/75 text-[11.5px] font-medium text-(--fnx-secondary) transition-colors hover:border-(--fnx-hairline-hover) hover:text-(--fnx-fg)"
                        >
                           <span>
                              {translate(zh, 'hud.side.open_full_history')}
                           </span>
                           <ExternalLink className="size-3" />
                        </button>
                     </div>
                  </div>
               )}

               {sidePanelTab === 'web' && activeWebPanel && (
                  <div
                     ref={webViewportRef}
                     data-fnx="side-web-viewport"
                     className="flex flex-1 flex-col overflow-hidden bg-transparent"
                  />
               )}
            </div>
         </div>
      </div>
   ) : null;

   return (
      <>
         <aside
            ref={sideAsideRef}
            data-hud-chrome="sidepanel"
            data-fnx="side-panel"
            onTransitionEnd={() => {
               requestLayoutSync();
               if (webPanelVisible) syncNativeSideWeb();
            }}
            style={{
               top: topOffset,
               height: `calc(100vh - ${topOffset + bottomOffset}px)`,
               width: `${totalWidth}px`,
               [isLeft ? 'left' : 'right']: sideOffset,
               zIndex: HUD_Z.shellRail,
            }}
            className={`fixed flex flex-row bg-(--fnx-bg) text-(--fnx-fg) ${
               resizing || webPanelVisible
                  ? 'select-none transition-none'
                  : 'transition-[width] duration-150'
            } ${
               frameActive || showDrawer
                  ? ''
                  : isLeft
                    ? 'border-r border-(--fnx-hairline-hover)'
                    : 'border-l border-(--fnx-hairline-hover)'
            }`}
         >
            {isLeft ? (
               <>
                  {railEl}
                  {drawerEl}
               </>
            ) : (
               <>
                  {drawerEl}
                  {railEl}
               </>
            )}
         </aside>

         {/* Click-away catcher for Rail Context Menu or Add Web Panel Popover */}
         {(ctxMenu || addWebOpen) && (
            <div
               onMouseDown={() => {
                  setCtxMenu(null);
                  setAddWebOpen(false);
               }}
               style={{ zIndex: HUD_Z.contextBackdrop }}
               className="fixed inset-0"
            />
         )}

         {/* SidePanel Rail Right-Click Context Menu (reuses PopoverShell + MenuRow) */}
         {ctxMenu && (
            <PopoverShell
               style={{
                  left: ctxMenu.x,
                  top: ctxMenu.y,
                  zIndex: HUD_Z.contextMenu,
               }}
               className="w-[224px] p-1.5"
            >
               {ctxMenu.target.kind === 'system' && (
                  <>
                     <MenuRow
                        icon={<ExternalLink className="size-3.5" />}
                        label={systemMetaMap[ctxMenu.target.id].fullPageTitle}
                        onClick={() => {
                           if (ctxMenu.target.kind === 'system') {
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: systemMetaMap[ctxMenu.target.id]
                                    .fullPageUrl,
                              });
                           }
                           setCtxMenu(null);
                        }}
                     />
                     <MenuRow
                        danger
                        icon={<Trash2 className="size-3.5" />}
                        label={translate(zh, 'hud.side.ctx_remove_btn')}
                        onClick={() => {
                           if (ctxMenu.target.kind === 'system') {
                              removeSystemItem(ctxMenu.target.id);
                           }
                           setCtxMenu(null);
                        }}
                     />
                     <MenuDivider />
                  </>
               )}

               {ctxMenu.target.kind === 'web' && (
                  <>
                     <MenuRow
                        icon={<ExternalLink className="size-3.5" />}
                        label={translate(zh, 'hud.side.ctx_open_new_tab')}
                        onClick={() => {
                           if (ctxMenu.target.kind === 'web') {
                              hudIpc({
                                 type: 'NEW_TAB',
                                 url: ctxMenu.target.url,
                              });
                           }
                           setCtxMenu(null);
                        }}
                     />
                     <MenuRow
                        danger
                        icon={<Trash2 className="size-3.5" />}
                        label={translate(zh, 'hud.side.ctx_remove_web')}
                        onClick={() => {
                           if (ctxMenu.target.kind === 'web') {
                              removeWebPanel(ctxMenu.target.id);
                           }
                           setCtxMenu(null);
                        }}
                     />
                     <MenuDivider />
                  </>
               )}

               {/* Restore any hidden system buttons */}
               {hiddenSystemPanelIds.length > 0 && (
                  <>
                     <div className="px-2.5 py-1 font-mono text-[10px] tracking-wider text-(--fnx-muted) uppercase">
                        {translate(zh, 'hud.side.ctx_add_system')}
                     </div>
                     {hiddenSystemPanelIds.map((hid) => (
                        <MenuRow
                           key={hid}
                           icon={<Plus className="size-3.5" />}
                           label={systemMetaMap[hid].label}
                           onClick={() => {
                              addSystemItem(hid);
                              setCtxMenu(null);
                           }}
                        />
                     ))}
                     <MenuDivider />
                  </>
               )}

               {/* Pin current page or add custom website */}
               {isLinkablePage && !currentPageAlreadyPinned && (
                  <MenuRow
                     icon={<Globe className="size-3.5" />}
                     label={translate(zh, 'hud.side.ctx_pin_current', {
                        v0: curHost,
                     })}
                     onClick={() => {
                        addWebPanel(activeTab?.title || curHost, curUrl, true);
                        setCtxMenu(null);
                     }}
                  />
               )}
               <MenuRow
                  icon={<Plus className="size-3.5" />}
                  label={translate(zh, 'hud.side.add_web_panel')}
                  onClick={() => openAddWebModal(false)}
               />

               <MenuDivider />

               {/* Quick dock side switch & hide */}
               <MenuRow
                  icon={<ArrowLeftRight className="size-3.5" />}
                  label={translate(
                     zh,
                     isLeft
                        ? 'hud.side.ctx_move_right'
                        : 'hud.side.ctx_move_left',
                  )}
                  onClick={() => {
                     const nextSide = isLeft ? 'right' : 'left';
                     patchConfigOptimistic({ side_panel_side: nextSide });
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        side_panel_side: nextSide,
                     });
                     setCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<EyeOff className="size-3.5" />}
                  label={translate(zh, 'hud.side.ctx_hide_sidebar')}
                  shortcut={sidePanelShortcut}
                  onClick={() => {
                     setCtxMenu(null);
                     setSidePanelOpen(false);
                     setSideRailOpen(false);
                  }}
               />
            </PopoverShell>
         )}

         {/* Compact Inline Add Web Panel Popover (reuses PopoverShell + PopoverHeader) */}
         {addWebOpen && (
            <PopoverShell
               style={{
                  top: topOffset + 12,
                  [isLeft ? 'left' : 'right']: sideOffset + RAIL_WIDTH + 8,
                  zIndex: HUD_Z.contextMenu,
               }}
               className="w-[296px] p-3.5"
            >
               <PopoverHeader
                  icon={<Globe className="size-3.5 text-(--fnx-accent)" />}
                  title={translate(zh, 'hud.side.add_web_panel')}
                  right={
                     <IconButton
                        size="sm"
                        muted
                        onClick={() => setAddWebOpen(false)}
                     >
                        <X className="size-3.5" />
                     </IconButton>
                  }
                  className="mb-3"
               />
               <div className="space-y-2.5">
                  <div>
                     <PopoverFieldLabel>
                        {translate(zh, 'hud.side.web_name_label')}
                     </PopoverFieldLabel>
                     <input
                        type="text"
                        autoFocus
                        value={addWebLabel}
                        onChange={(e) => setAddWebLabel(e.target.value)}
                        placeholder={translate(
                           zh,
                           'hud.side.web_name_placeholder',
                        )}
                        className="h-8 w-full rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 text-[12.5px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none focus:border-(--fnx-accent)/80"
                     />
                  </div>
                  <div>
                     <PopoverFieldLabel>URL</PopoverFieldLabel>
                     <input
                        type="text"
                        value={addWebUrl}
                        onChange={(e) => setAddWebUrl(e.target.value)}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter') {
                              e.preventDefault();
                              if (addWebPanel(addWebLabel, addWebUrl, true)) {
                                 setAddWebOpen(false);
                              }
                           }
                        }}
                        placeholder="https://chatgpt.com"
                        className="h-8 w-full rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 font-mono text-[12px] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none focus:border-(--fnx-accent)/80"
                     />
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                     <button
                        type="button"
                        onClick={() => setAddWebOpen(false)}
                        className="h-7.5 cursor-pointer rounded-lg px-2.5 text-[12px] text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                     >
                        {translate(zh, 'hud.side.cancel')}
                     </button>
                     <button
                        type="button"
                        disabled={!addWebUrl.trim()}
                        onClick={() => {
                           if (addWebPanel(addWebLabel, addWebUrl, true)) {
                              setAddWebOpen(false);
                           }
                        }}
                        className="h-7.5 cursor-pointer rounded-lg bg-(--fnx-accent) px-3 text-[12px] font-semibold text-(--fnx-on-accent) transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-45"
                     >
                        {translate(zh, 'hud.side.add_confirm')}
                     </button>
                  </div>
               </div>
            </PopoverShell>
         )}
      </>
   );
};
