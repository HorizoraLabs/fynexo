import React, { useMemo, useRef, useState } from 'react';
import {
  Minus,
  Moon,
  Pin,
  Plus,
  Search,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatHost } from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';
import type { TabGroup, TabItem } from '../types';

const GROUP_COLOR_MAP: Record<string, string> = {
  blue: '#60a5fa',
  purple: '#a78bfa',
  emerald: '#34d399',
  amber: '#fbbf24',
  rose: '#fb7185',
  cyan: '#22d3ee',
};

export const WindowControls: React.FC = () => {
  const { styles, tabsState, config, setActivePopover, setActiveModal, zh } = useHud();
  const ctrlStyle = String(styles.tokens?.window_controls_style || 'windows').toLowerCase();

  const requestClose = () => {
    if (config.confirm_window_close !== false && tabsState.tabs.length > 1) {
      setActivePopover(null);
      setActiveModal('confirm_close');
    } else {
      hudIpc({ type: 'WINDOW_CLOSE' });
    }
  };

  if (ctrlStyle === 'macos') {
    return (
      <div className="flex shrink-0 items-center gap-2 px-2.5" onMouseDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={requestClose}
          title={zh ? '关闭窗口' : 'Close'}
          className="h-3 w-3 cursor-pointer rounded-full bg-[#ff5f57] hover:brightness-110"
        />
        <button
          type="button"
          onClick={() => hudIpc({ type: 'WINDOW_MINIMIZE' })}
          title={zh ? '最小化' : 'Minimize'}
          className="h-3 w-3 cursor-pointer rounded-full bg-[#febc2e] hover:brightness-110"
        />
        <button
          type="button"
          onClick={() => hudIpc({ type: 'WINDOW_MAXIMIZE' })}
          title={zh ? '最大化' : 'Maximize'}
          className="h-3 w-3 cursor-pointer rounded-full bg-[#28c840] hover:brightness-110"
        />
      </div>
    );
  }

  return (
    <div className="flex h-full shrink-0 items-center" onMouseDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => hudIpc({ type: 'WINDOW_MINIMIZE' })}
        title={zh ? '最小化' : 'Minimize'}
        className="flex h-full w-10 cursor-pointer items-center justify-center text-[var(--fnx-secondary)] transition-colors hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => hudIpc({ type: 'WINDOW_MAXIMIZE' })}
        title={zh ? '最大化 / 还原' : 'Maximize'}
        className="flex h-full w-10 cursor-pointer items-center justify-center text-[var(--fnx-secondary)] transition-colors hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
      >
        <Square className="h-3 w-3" />
      </button>
      <button
        type="button"
        onClick={requestClose}
        title={zh ? '关闭窗口' : 'Close'}
        className="flex h-full w-10 cursor-pointer items-center justify-center text-[var(--fnx-secondary)] transition-colors hover:bg-[#e81123] hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export const TabStrip: React.FC<{ vertical?: boolean; compact?: boolean }> = ({
  vertical = false,
  compact = false,
}) => {
  const {
    config,
    styles,
    tabsState,
    zh,
    splitTabId,
    setActiveModal,
    setTabCtxMenu,
    setHoverCard,
  } = useHud();

  const [dragTabId, setDragTabId] = useState<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);

  const tabs = tabsState.tabs;
  const groups = tabsState.groups ?? [];
  const groupById = useMemo(() => {
    const m = new Map<string, TabGroup>();
    for (const g of groups) m.set(g.id, g);
    return m;
  }, [groups]);

  const tabStyle = (styles.tabs ?? {}) as Record<string, unknown>;
  const tabHeight = String(tabStyle.height || '30px');
  const tabWidth = String(tabStyle.width || '200px');
  const tabMinWidth = String(tabStyle.min_width || '84px');
  const closeHoverOnly = tabStyle.close_on_hover_only !== false;

  const handleTabDoubleClick = (tab: TabItem) => {
    const act = String(config.tab_dblclick_action || 'none');
    if (act === 'close') hudIpc({ type: 'CLOSE_TAB', id: tab.id });
    else if (act === 'reload') hudIpc({ type: 'RELOAD_TAB', id: tab.id });
    else if (act === 'duplicate') hudIpc({ type: 'DUPLICATE_TAB', id: tab.id });
    else if (act === 'pin') hudIpc({ type: 'TOGGLE_PIN_TAB', id: tab.id });
    else if (act === 'mute') hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tab.id });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!config.wheel_switch_tabs || tabs.length < 2) return;
    e.preventDefault();
    const curIdx = tabs.findIndex((t) => t.id === tabsState.active_id || t.is_active);
    if (curIdx < 0) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = tabs[(curIdx + dir + tabs.length) % tabs.length];
    if (next) hudIpc({ type: 'SWITCH_TAB', id: next.id });
  };

  const renderTab = (tab: TabItem) => {
    const isActive = tab.id === tabsState.active_id || tab.is_active;
    const isSplit = splitTabId > 0 && splitTabId === tab.id;
    const grp = tab.group_id ? groupById.get(tab.group_id) : undefined;
    const grpColor = grp ? GROUP_COLOR_MAP[grp.color] || '#60a5fa' : undefined;

    return (
      <div
        key={tab.id}
        data-fnx="tab-item"
        data-active={isActive ? '1' : '0'}
        draggable
        onDragStart={(e) => {
          setDragTabId(tab.id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(tab.id));
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (dragTabId !== null && dragTabId !== tab.id) {
            const toIdx = tabs.findIndex((t) => t.id === tab.id);
            if (toIdx >= 0) {
              hudIpc({ type: 'REORDER_TAB', id: dragTabId, to_index: toIdx });
            }
          }
          setDragTabId(null);
        }}
        onDragEnd={() => setDragTabId(null)}
        onMouseDown={(e) => {
          e.stopPropagation();
          if (e.button === 1) {
            e.preventDefault();
            hudIpc({ type: 'CLOSE_TAB', id: tab.id });
          } else if (e.button === 0 && !isActive) {
            hudIpc({ type: 'SWITCH_TAB', id: tab.id });
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          handleTabDoubleClick(tab);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setHoverCard(null);
          setTabCtxMenu({ tab, x: e.clientX, y: e.clientY });
        }}
        onMouseEnter={(e) => {
          if (config.tab_hover_preview === false) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = window.setTimeout(() => {
            setHoverCard({ tab, x: rect.left, y: rect.bottom + 6 });
          }, 420);
        }}
        onMouseLeave={() => {
          if (hoverTimerRef.current) {
            window.clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
          }
          setHoverCard(null);
        }}
        style={
          vertical
            ? { height: '32px' }
            : tab.pinned
              ? { height: tabHeight, width: '36px', minWidth: '36px' }
              : {
                  height: tabHeight,
                  flex: compact ? '0 1 160px' : `0 1 ${tabWidth}`,
                  minWidth: compact ? '72px' : tabMinWidth,
                  maxWidth: tabWidth,
                }
        }
        className={`group relative flex shrink-0 cursor-pointer items-center gap-2 rounded-(--r-md) border px-2 text-[12px] transition-colors ${
          isActive
            ? 'border-[var(--fnx-border-hover)] bg-[var(--fnx-tab-active)] font-medium text-[var(--fnx-fg)] shadow-xs'
            : 'border-transparent bg-transparent text-[var(--fnx-secondary)] hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]'
        } ${tab.suspended ? 'opacity-65' : ''}`}
      >
        {/* Group indicator bar */}
        {grpColor && (
          <span
            className="pointer-events-none absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
            style={{ background: grpColor }}
          />
        )}

        {/* Favicon / emblem */}
        <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
          <SiteEmblem
            url={tab.url}
            title={tab.title}
            incognito={Boolean(tab.private_ephemeral || config.incognito)}
            size="sm"
          />
          {tab.suspended && (
            <Moon className="absolute -right-1 -bottom-1 h-2.5 w-2.5 text-[var(--fnx-muted)]" />
          )}
        </div>

        {/* Title (hidden for pinned horizontal tabs) */}
        {(!tab.pinned || vertical) && (
          <span className="min-w-0 flex-1 truncate">
            {tab.title || formatHost(tab.url) || (zh ? '新标签页' : 'New Tab')}
          </span>
        )}

        {/* Split badge */}
        {isSplit && !tab.pinned && (
          <span className="rounded bg-[var(--fnx-accent-bg)] px-1 font-mono text-[9.5px] text-(--fnx-accent)">
            2
          </span>
        )}

        {/* Pinned icon in vertical mode */}
        {tab.pinned && vertical && <Pin className="h-3 w-3 shrink-0 text-[var(--fnx-muted)]" />}

        {/* Audio / mute indicator */}
        {(tab.playing_audio || tab.muted) && !tab.pinned && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tab.id });
            }}
            title={tab.muted ? (zh ? '取消静音' : 'Unmute') : (zh ? '静音标签页' : 'Mute tab')}
            className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-(--fnx-accent) hover:bg-[var(--fnx-elevated)]"
          >
            {tab.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
          </button>
        )}

        {/* Close button */}
        {!tab.pinned && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              hudIpc({ type: 'CLOSE_TAB', id: tab.id });
            }}
            title={zh ? '关闭标签页 (Ctrl+W)' : 'Close tab (Ctrl+W)'}
            className={`flex h-4.5 w-4.5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[var(--fnx-muted)] transition-opacity hover:bg-[var(--fnx-elevated)] hover:text-[var(--fnx-fg)] ${
              closeHoverOnly && !isActive ? 'opacity-0 group-hover:opacity-100' : 'opacity-80 hover:opacity-100'
            }`}
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  };

  // Render tabs with collapsible group chips
  const renderedItems: React.ReactNode[] = [];
  const emittedGroups = new Set<string>();
  for (const tab of tabs) {
    if (tab.group_id && groupById.has(tab.group_id)) {
      const grp = groupById.get(tab.group_id)!;
      if (!emittedGroups.has(grp.id)) {
        emittedGroups.add(grp.id);
        const col = GROUP_COLOR_MAP[grp.color] || '#60a5fa';
        renderedItems.push(
          <button
            key={`grp_${grp.id}`}
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => hudIpc({ type: 'TOGGLE_TAB_GROUP_COLLAPSE', group_id: grp.id })}
            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium transition-opacity hover:opacity-90"
            style={{
              borderColor: col,
              color: col,
              background: `${col}1c`,
            }}
            title={grp.collapsed ? (zh ? '展开标签组' : 'Expand group') : (zh ? '折叠标签组' : 'Collapse group')}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: col }} />
            <span className="max-w-[90px] truncate">{grp.title}</span>
          </button>
        );
      }
      if (grp.collapsed && tab.id !== tabsState.active_id) {
        continue;
      }
    }
    renderedItems.push(renderTab(tab));
  }

  if (vertical) {
    return (
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 py-2" onWheel={handleWheel}>
        {renderedItems}
        <button
          type="button"
          onClick={() => hudIpc({ type: 'NEW_TAB' })}
          className="mt-1 flex h-8 w-full cursor-pointer items-center gap-2 rounded-(--r-md) border border-dashed border-[var(--fnx-border)] px-2.5 text-[12px] text-[var(--fnx-secondary)] transition-colors hover:border-[var(--fnx-border-hover)] hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{zh ? '新建标签页' : 'New Tab'}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onWheel={handleWheel}
    >
      {renderedItems}
      <button
        type="button"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => hudIpc({ type: 'NEW_TAB' })}
        title={zh ? '新建标签页 (Ctrl+T)' : 'New tab (Ctrl+T)'}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) text-[var(--fnx-secondary)] transition-colors hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setActiveModal('tab_search')}
        title={zh ? '搜索标签页' : 'Search tabs'}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-(--r-md) text-[var(--fnx-muted)] transition-colors hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
      >
        <Search className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
