import React, { useEffect, useState } from 'react';
import {
   Activity,
   Bookmark,
   BookOpen,
   Camera,
   ChevronRight,
   Code2,
   Columns2,
   Download,
   ExternalLink,
   FileText,
   FolderOpen,
   History,
   KeyRound,
   Languages,
   Layers,
   Moon,
   PanelLeft,
   PanelTop,
   Pause,
   Pin,
   Play,
   Plus,
   Puzzle,
   Search,
   Settings,
   Shield,
   ShieldOff,
   Sliders,
   Sparkles,
   Trash2,
   User,
   Volume2,
   VolumeX,
   X,
} from 'lucide-react';
import { Button, Switch } from '@/components/Primitives';
import { SiteEmblem } from '@/components/SiteEmblem';
import { formatBytes, formatHost, formatSpeed } from '@/lib/ipc';
import { hudIpc, useHud } from '../HudContext';

const PopoverShell: React.FC<{
   children: React.ReactNode;
   className?: string;
   style?: React.CSSProperties;
}> = ({ children, className = '', style }) => (
   <div
      data-hud-region="overlay"
      data-hud-radius="12"
      onMouseDown={(e) => e.stopPropagation()}
      style={style}
      className={`fixed z-50 rounded-(--r-lg) border border-[var(--fnx-hairline-hover)] bg-(--fnx-panel) text-(--fnx-fg) shadow-[0_14px_38px_rgba(0,0,0,0.4)] ${className}`}
   >
      {children}
   </div>
);

const MenuRow: React.FC<{
   icon?: React.ReactNode;
   label: string;
   shortcut?: string;
   active?: boolean;
   danger?: boolean;
   onClick: () => void;
}> = ({ icon, label, shortcut, active, danger, onClick }) => (
   <button
      type="button"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-md) px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
         danger
            ? 'text-[#f87171] hover:bg-[#ef4444]/15'
            : active
              ? 'bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
              : 'text-(--fnx-fg) hover:bg-[var(--fnx-hover)]'
      }`}
   >
      {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {shortcut && (
         <kbd className="font-mono text-[10.5px] text-(--fnx-muted)">
            {shortcut}
         </kbd>
      )}
   </button>
);

export const Popovers: React.FC<{
   anchorTop: number;
   dockBottom?: boolean;
}> = ({ anchorTop, dockBottom = false }) => {
   const {
      boot,
      config,
      styles,
      activeTab,
      zh,
      downloads,
      pageBlocked,
      siteCookies,
      perfStats,
      activePopover,
      setActivePopover,
      openFolderName,
      folderAnchorX,
      setActiveModal,
      tabCtxMenu,
      setTabCtxMenu,
      hoverCard,
      vaultMatches,
      clearVaultMatches,
      vaultSavePrompt,
      clearVaultSavePrompt,
      popupBlocked,
      clearPopupBlocked,
      showToast,
   } = useHud();

   const curUrl = activeTab?.url || '';
   const curHost = formatHost(curUrl);
   const isInternal = !curUrl || curUrl.startsWith('fynexo://');
   const zoomPct = Math.round((Number(config.default_zoom) || 1) * 100);
   const edgePx = Math.max(40, anchorTop + 6);
   const vAnchor: React.CSSProperties = dockBottom
      ? { bottom: edgePx }
      : { top: edgePx };
   const blockedItems = Array.isArray(pageBlocked.items)
      ? pageBlocked.items
      : (pageBlocked.blocked_hosts ?? []).map((host) => ({ host, count: 1 }));
   const vaultList = vaultMatches?.matches ?? vaultMatches?.entries ?? [];
   const totalRam =
      perfStats?.total_mb ?? perfStats?.total_ram_mb ?? perfStats?.ram_mb;
   const hostRam = perfStats?.host_mb ?? perfStats?.host_ram_mb;
   const webviewRam = perfStats?.webview_mb ?? perfStats?.webview_ram_mb;

   const [moreToolsOpen, setMoreToolsOpen] = useState(false);

   useEffect(() => {
      if (activePopover !== 'main_menu') setMoreToolsOpen(false);
   }, [activePopover]);

   const close = () => setActivePopover(null);

   return (
      <>
         {/* 1. Main Menu (⋮) */}
         {activePopover === 'main_menu' && (
            <PopoverShell
               style={{ ...vAnchor, right: 10 }}
               className="w-[264px] max-h-[calc(100vh-96px)] overflow-y-auto p-1.5"
            >
               <MenuRow
                  icon={<Plus className="h-3.5 w-3.5" />}
                  label={zh ? '新建标签页' : 'New Tab'}
                  shortcut="Ctrl+T"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<ExternalLink className="h-3.5 w-3.5" />}
                  label={zh ? '新建窗口' : 'New Window'}
                  shortcut="Ctrl+N"
                  onClick={() => {
                     hudIpc({ type: 'NEW_WINDOW', incognito: false });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Shield className="h-3.5 w-3.5" />}
                  label={zh ? '新建无痕窗口' : 'New InPrivate Window'}
                  shortcut="Ctrl+Shift+N"
                  onClick={() => {
                     hudIpc({ type: 'NEW_WINDOW', incognito: true });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               {/* Zoom row */}
               <div className="flex items-center justify-between px-2.5 py-1 text-[12.5px]">
                  <span className="text-(--fnx-secondary)">
                     {zh ? '缩放' : 'Zoom'}
                  </span>
                  <div className="flex items-center gap-1">
                     <Button
                        size="sm"
                        onClick={() =>
                           hudIpc({ type: 'SET_ZOOM', delta: -0.1 })
                        }
                     >
                        −
                     </Button>
                     <button
                        type="button"
                        onClick={() => hudIpc({ type: 'SET_ZOOM', zoom: 1.0 })}
                        className="min-w-[44px] cursor-pointer rounded px-1.5 py-0.5 font-mono text-[11.5px] text-(--fnx-fg) hover:bg-[var(--fnx-hover)]"
                     >
                        {zoomPct}%
                     </button>
                     <Button
                        size="sm"
                        onClick={() => hudIpc({ type: 'SET_ZOOM', delta: 0.1 })}
                     >
                        +
                     </Button>
                  </div>
               </div>

               <div className="my-1.5 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<History className="h-3.5 w-3.5" />}
                  label={zh ? '浏览历史' : 'History'}
                  shortcut="Ctrl+H"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://history' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Bookmark className="h-3.5 w-3.5" />}
                  label={zh ? '书签与稍后阅读' : 'Bookmarks & Reading List'}
                  shortcut="Ctrl+Shift+B"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://bookmarks' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Download className="h-3.5 w-3.5" />}
                  label={zh ? '下载管理' : 'Downloads'}
                  shortcut="Ctrl+J"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://downloads' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<KeyRound className="h-3.5 w-3.5" />}
                  label={zh ? '密码保险库' : 'Passwords'}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_TAB',
                        url: 'fynexo://settings#sec-passwords',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Puzzle className="h-3.5 w-3.5" />}
                  label={zh ? '扩展与用户脚本' : 'Extensions'}
                  onClick={() => {
                     hudIpc({
                        type: 'NEW_TAB',
                        url: 'fynexo://settings#sec-extensions',
                     });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<Search className="h-3.5 w-3.5" />}
                  label={zh ? '页内查找' : 'Find in Page'}
                  shortcut="Ctrl+F"
                  onClick={() => {
                     hudIpc({ type: 'CONTENT_ACTION', action: 'open_find' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<BookOpen className="h-3.5 w-3.5" />}
                  label={zh ? '切换阅读模式' : 'Toggle Reader Mode'}
                  shortcut="Alt+R"
                  onClick={() => {
                     hudIpc({
                        type: 'CONTENT_ACTION',
                        action: 'toggle_reader',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={
                     String(styles.topbar?.layout || 'deck').toLowerCase() ===
                     'vertical' ? (
                        <PanelTop className="h-3.5 w-3.5" />
                     ) : (
                        <PanelLeft className="h-3.5 w-3.5" />
                     )
                  }
                  label={
                     String(styles.topbar?.layout || 'deck').toLowerCase() ===
                     'vertical'
                        ? zh
                           ? '切换到顶部标签栏'
                           : 'Switch to Top Tabs'
                        : zh
                          ? '切换到侧边垂直标签'
                          : 'Switch to Vertical Sidebar'
                  }
                  onClick={() => {
                     const isVert =
                        String(
                           styles.topbar?.layout || 'deck',
                        ).toLowerCase() === 'vertical';
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        layout: isVert ? 'deck' : 'vertical',
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Moon className="h-3.5 w-3.5" />}
                  label={zh ? '智能强制暗黑' : 'Smart Force Dark'}
                  active={Boolean(config.force_dark)}
                  onClick={() => {
                     hudIpc({
                        type: 'PATCH_HUD_PREFS',
                        force_dark: !config.force_dark,
                     });
                     close();
                  }}
               />
               <MenuRow
                  icon={<Languages className="h-3.5 w-3.5" />}
                  label={zh ? '翻译当前网页' : 'Translate Page'}
                  onClick={() => {
                     hudIpc({
                        type: 'CONTENT_ACTION',
                        action: 'toggle_translate',
                     });
                     close();
                  }}
               />

               <div className="my-1.5 border-t border-(--fnx-border)" />

               {/* Collapsible More Tools drawer so first-time users see a clean, focused menu */}
               <button
                  type="button"
                  onClick={() => setMoreToolsOpen((v) => !v)}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-(--r-md) px-2.5 py-1.5 text-left text-[12.5px] text-(--fnx-secondary) transition-colors hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg)"
               >
                  <Sliders className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1 truncate">
                     {zh ? '更多工具' : 'More Tools'}
                  </span>
                  <ChevronRight
                     className={`h-3.5 w-3.5 shrink-0 text-(--fnx-muted) transition-transform duration-150 ${
                        moreToolsOpen ? 'rotate-90' : ''
                     }`}
                  />
               </button>

               {moreToolsOpen && (
                  <div className="mt-1 space-y-0.5 rounded-(--r-md) border border-(--fnx-border)/70 bg-(--fnx-surface)/60 p-1">
                     <MenuRow
                        icon={<Columns2 className="h-3.5 w-3.5" />}
                        label={zh ? '切换分屏视图' : 'Toggle Split View'}
                        onClick={() => {
                           hudIpc({ type: 'TOGGLE_SPLIT_VIEW' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<Camera className="h-3.5 w-3.5" />}
                        label={zh ? '长截屏保存' : 'Full-Page Screenshot'}
                        onClick={() => {
                           hudIpc({ type: 'CAPTURE_FULL_SCREENSHOT' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<FileText className="h-3.5 w-3.5" />}
                        label={zh ? '另存为 PDF' : 'Save Page as PDF'}
                        onClick={() => {
                           hudIpc({ type: 'SAVE_PAGE_PDF' });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<FileText className="h-3.5 w-3.5" />}
                        label={
                           zh ? '导出 Markdown 笔记' : 'Export Page as Markdown'
                        }
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'export_markdown',
                           });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<Download className="h-3.5 w-3.5" />}
                        label={zh ? '保存离线网页 (HTML)' : 'Save Offline HTML'}
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'save_offline_archive',
                           });
                           close();
                        }}
                     />
                     <MenuRow
                        icon={<ExternalLink className="h-3.5 w-3.5" />}
                        label={
                           zh ? '分享 / 网址卡片' : 'Share / Copy Link Card'
                        }
                        onClick={() => {
                           close();
                           setActiveModal('qr_code');
                        }}
                     />
                     <MenuRow
                        icon={<Sparkles className="h-3.5 w-3.5" />}
                        label={zh ? '命令面板' : 'Command Palette'}
                        shortcut="Ctrl+K"
                        onClick={() => {
                           close();
                           setActiveModal('command_palette');
                        }}
                     />
                     <MenuRow
                        icon={<Activity className="h-3.5 w-3.5" />}
                        label={zh ? '任务管理器 (内存)' : 'Task Manager (RAM)'}
                        onClick={() => {
                           hudIpc({ type: 'GET_RESOURCE_USAGE' });
                           setActivePopover('taskmgr');
                        }}
                     />
                     <MenuRow
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        label={zh ? '清理浏览数据…' : 'Clear Browsing Data...'}
                        onClick={() => {
                           close();
                           setActiveModal('clear_data');
                        }}
                     />
                     <MenuRow
                        icon={<Code2 className="h-3.5 w-3.5" />}
                        label={zh ? '开发者工具' : 'Developer Tools'}
                        shortcut="F12"
                        onClick={() => {
                           hudIpc({ type: 'OPEN_DEVTOOLS' });
                           close();
                        }}
                     />

                     {(boot.profiles ?? []).length > 1 && (
                        <>
                           <div className="my-1 border-t border-(--fnx-border)" />
                           <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                              {zh ? '切换配置文件' : 'Profiles'}
                           </div>
                           {(boot.profiles ?? []).map((prof) => {
                              const isCur =
                                 prof.id ===
                                 (boot.active_profile_id || 'default');
                              return (
                                 <MenuRow
                                    key={prof.id}
                                    icon={
                                       <span
                                          className="inline-block h-2.5 w-2.5 rounded-full"
                                          style={{
                                             background:
                                                prof.avatar_color ||
                                                'var(--fnx-accent)',
                                          }}
                                       />
                                    }
                                    label={prof.name}
                                    active={isCur}
                                    onClick={() => {
                                       if (!isCur)
                                          hudIpc({
                                             type: 'LAUNCH_PROFILE',
                                             id: prof.id,
                                          });
                                       close();
                                    }}
                                 />
                              );
                           })}
                        </>
                     )}
                  </div>
               )}

               <div className="my-1.5 border-t border-(--fnx-border)" />

               <MenuRow
                  icon={<Settings className="h-3.5 w-3.5" />}
                  label={zh ? '偏好设置' : 'Preferences'}
                  shortcut="Ctrl+,"
                  onClick={() => {
                     hudIpc({ type: 'NEW_TAB', url: 'fynexo://settings' });
                     close();
                  }}
               />
            </PopoverShell>
         )}

         {/* 2. Adblock Shield Popover */}
         {activePopover === 'shield' && (
            <PopoverShell
               style={{ ...vAnchor, right: 44 }}
               className="w-[310px] p-3.5 space-y-3"
            >
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <Shield className="h-4 w-4 text-(--fnx-accent)" />
                     <span className="text-[13.5px] font-semibold">
                        {zh ? '广告拦截护盾' : 'Adblock Shield'}
                     </span>
                  </div>
                  <Switch
                     checked={config.adblock !== false}
                     onChange={(v) =>
                        hudIpc({ type: 'PATCH_HUD_PREFS', adblock: v })
                     }
                  />
               </div>

               {!isInternal && curHost && (
                  <div className="flex items-center justify-between rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-2 text-[12px]">
                     <span className="truncate font-mono text-(--fnx-fg)">
                        {curHost}
                     </span>
                     <Button
                        size="sm"
                        onClick={() => {
                           hudIpc({
                              type: 'SHIELD_TOGGLE_WHITELIST',
                              host: curHost,
                           });
                           showToast(
                              zh
                                 ? `已切换 ${curHost} 白名单状态`
                                 : `Toggled whitelist for ${curHost}`,
                           );
                        }}
                     >
                        {(boot.adblock_whitelist ?? []).includes(curHost)
                           ? zh
                              ? '恢复拦截'
                              : 'Enable Shield'
                           : zh
                             ? '信任此站'
                             : 'Trust Site'}
                     </Button>
                  </div>
               )}

               <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-(--fnx-muted)">
                     <span>
                        {zh ? '当前页面已拦截域名' : 'Blocked on this page'}
                     </span>
                     <span className="font-mono">{blockedItems.length}</span>
                  </div>
                  {blockedItems.length === 0 ? (
                     <div className="rounded-(--r-md) bg-(--fnx-surface) px-2.5 py-2 text-[11.5px] text-(--fnx-muted)">
                        {zh
                           ? '当前页面暂无拦截记录。'
                           : 'No trackers blocked on this page yet.'}
                     </div>
                  ) : (
                     <div className="max-h-[160px] space-y-1 overflow-y-auto">
                        {blockedItems.map((it) => (
                           <div
                              key={it.host}
                              className="flex items-center justify-between gap-2 rounded bg-(--fnx-surface) px-2 py-1 font-mono text-[11px]"
                           >
                              <span className="truncate text-(--fnx-secondary)">
                                 {it.host}
                                 {it.count && it.count > 1
                                    ? ` (${it.count})`
                                    : ''}
                              </span>
                              <button
                                 type="button"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'SHIELD_ALLOW_THIRD_PARTY_HOST',
                                       host: it.host,
                                       page_host: curHost,
                                    });
                                    showToast(
                                       zh
                                          ? `已放行：${it.host}`
                                          : `Allowed: ${it.host}`,
                                    );
                                 }}
                                 className="shrink-0 cursor-pointer text-(--fnx-accent) hover:underline"
                              >
                                 {zh ? '放行' : 'Allow'}
                              </button>
                           </div>
                        ))}
                     </div>
                  )}
               </div>

               <div className="flex items-center justify-between gap-2 border-t border-(--fnx-border) pt-2.5">
                  {!isInternal && (
                     <Button
                        size="sm"
                        onClick={() => {
                           hudIpc({
                              type: 'CONTENT_ACTION',
                              action: 'start_element_picker',
                           });
                           close();
                        }}
                     >
                        {zh ? '手动屏蔽元素' : 'Pick Element'}
                     </Button>
                  )}
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: 'fynexo://settings#sec-rules',
                        });
                        close();
                     }}
                  >
                     {zh ? '护盾设置' : 'Shield Settings'}
                  </Button>
               </div>
            </PopoverShell>
         )}

         {/* 3. Site Info Popover */}
         {activePopover === 'site_info' && (
            <PopoverShell
               style={{ ...vAnchor, left: 110 }}
               className="w-[310px] p-3.5 space-y-3"
            >
               <div>
                  <div className="truncate text-[13.5px] font-semibold">
                     {isInternal ? 'Fynexo Internal' : curHost || curUrl}
                  </div>
                  <div className="text-[11.5px] text-(--fnx-muted)">
                     {isInternal
                        ? zh
                           ? '受保护的内置页面'
                           : 'Protected internal page'
                        : curUrl.startsWith('https://')
                          ? zh
                             ? '连接已通过 HTTPS 加密'
                             : 'Connection is secure (HTTPS)'
                          : zh
                            ? '明文 HTTP 连接（不安全）'
                            : 'Connection is not secure (HTTP)'}
                  </div>
               </div>

               {!isInternal && (
                  <>
                     <div className="space-y-1.5 border-t border-(--fnx-border) pt-2.5">
                        <div className="flex items-center justify-between text-[12px]">
                           <span className="text-(--fnx-secondary)">
                              {zh ? 'Cookie 数量' : 'Cookies'}
                           </span>
                           <span className="font-mono text-[11.5px]">
                              {siteCookies.length}
                           </span>
                        </div>
                        {siteCookies.length > 0 && (
                           <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                 hudIpc({
                                    type: 'CLEAR_ORIGIN_COOKIES',
                                    uri: curUrl,
                                 });
                                 showToast(
                                    zh
                                       ? '已清除当前站点 Cookie'
                                       : 'Cleared site cookies',
                                 );
                              }}
                           >
                              {zh
                                 ? '清除当前站点 Cookie'
                                 : 'Clear Site Cookies'}
                           </Button>
                        )}
                     </div>

                     <div className="flex items-center justify-between border-t border-(--fnx-border) pt-2.5 text-[12px]">
                        <span className="text-(--fnx-secondary)">
                           {zh ? '此站点强制暗黑' : 'Site Force Dark'}
                        </span>
                        <div className="flex gap-1">
                           {(['auto', 'on', 'off'] as const).map((dm) => (
                              <Button
                                 key={dm}
                                 size="sm"
                                 onClick={() => {
                                    hudIpc({
                                       type: 'PATCH_HUD_PREFS',
                                       site_override: {
                                          domain: curHost,
                                          dark_mode: dm,
                                       },
                                    });
                                    showToast(`${curHost}: ${dm}`);
                                 }}
                              >
                                 {dm}
                              </Button>
                           ))}
                        </div>
                     </div>
                  </>
               )}
            </PopoverShell>
         )}

         {/* 4. Downloads Popover */}
         {activePopover === 'downloads' && (
            <PopoverShell
               style={{ ...vAnchor, right: 64 }}
               className="w-[330px] p-3 space-y-2.5"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">
                     {zh ? '最近下载' : 'Recent Downloads'}
                  </span>
                  <div className="flex gap-1">
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           hudIpc({ type: 'OPEN_DOWNLOADS_DIR' });
                           close();
                        }}
                     >
                        <FolderOpen className="h-3.5 w-3.5" />
                     </Button>
                     <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                           hudIpc({
                              type: 'NEW_TAB',
                              url: 'fynexo://downloads',
                           });
                           close();
                        }}
                     >
                        {zh ? '全部' : 'All'}
                     </Button>
                  </div>
               </div>

               {downloads.length === 0 ? (
                  <div className="py-6 text-center text-[12px] text-(--fnx-muted)">
                     {zh ? '暂无下载任务' : 'No recent downloads'}
                  </div>
               ) : (
                  <div className="max-h-[280px] space-y-2 overflow-y-auto">
                     {downloads.slice(0, 6).map((dl, idx) => {
                        const pct =
                           dl.total_bytes && dl.total_bytes > 0
                              ? Math.min(
                                   100,
                                   Math.round(
                                      ((dl.bytes_received || 0) /
                                         dl.total_bytes) *
                                         100,
                                   ),
                                )
                              : 0;
                        return (
                           <div
                              key={`${dl.id ?? idx}_${dl.name}`}
                              className="rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) p-2.5"
                           >
                              <div className="flex items-center justify-between gap-2">
                                 <span className="truncate text-[12px] font-medium text-(--fnx-fg)">
                                    {dl.name}
                                 </span>
                                 <div className="flex shrink-0 items-center gap-1">
                                    {dl.status === 'downloading' &&
                                       dl.id != null && (
                                          <button
                                             type="button"
                                             onClick={() =>
                                                hudIpc({
                                                   type: 'PAUSE_DOWNLOAD',
                                                   id: dl.id,
                                                })
                                             }
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:text-(--fnx-fg)"
                                          >
                                             <Pause className="h-3 w-3" />
                                          </button>
                                       )}
                                    {dl.status === 'paused' &&
                                       dl.id != null && (
                                          <button
                                             type="button"
                                             onClick={() =>
                                                hudIpc({
                                                   type: 'RESUME_DOWNLOAD',
                                                   id: dl.id,
                                                })
                                             }
                                             className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:text-(--fnx-fg)"
                                          >
                                             <Play className="h-3 w-3" />
                                          </button>
                                       )}
                                    {dl.status === 'completed' && (
                                       <button
                                          type="button"
                                          onClick={() =>
                                             hudIpc({
                                                type: 'OPEN_DOWNLOAD_FILE',
                                                filename: dl.name,
                                                id: dl.id,
                                             })
                                          }
                                          className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-(--fnx-accent) hover:bg-[var(--fnx-accent-bg)]"
                                       >
                                          {zh ? '打开' : 'Open'}
                                       </button>
                                    )}
                                 </div>
                              </div>
                              <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-(--fnx-muted)">
                                 <span>
                                    {dl.status === 'downloading'
                                       ? `${formatBytes(dl.bytes_received)} / ${formatBytes(dl.total_bytes)} · ${formatSpeed(dl.speed_bps)}`
                                       : dl.status === 'completed'
                                         ? formatBytes(
                                              dl.total_bytes ||
                                                 dl.bytes_received,
                                           )
                                         : dl.status}
                                 </span>
                                 {dl.status === 'downloading' && (
                                    <span>{pct}%</span>
                                 )}
                              </div>
                              {dl.status === 'downloading' && (
                                 <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-(--fnx-panel)">
                                    <div
                                       className="h-full bg-(--fnx-accent)"
                                       style={{ width: `${pct}%` }}
                                    />
                                 </div>
                              )}
                           </div>
                        );
                     })}
                  </div>
               )}
            </PopoverShell>
         )}

         {/* 5. Extensions Popover */}
         {activePopover === 'extensions' && (
            <PopoverShell
               style={{ ...vAnchor, right: 54 }}
               className="w-[290px] p-3 space-y-2.5"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">
                     {zh ? '已安装扩展' : 'Extensions'}
                  </span>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({
                           type: 'NEW_TAB',
                           url: 'fynexo://settings#sec-extensions',
                        });
                        close();
                     }}
                  >
                     {zh ? '管理' : 'Manage'}
                  </Button>
               </div>
               {(boot.chrome_extensions ?? []).length === 0 ? (
                  <div className="py-5 text-center text-[12px] text-(--fnx-muted)">
                     {zh
                        ? '暂未安装 Chrome 扩展，前往设置页可从商店或本地安装。'
                        : 'No Chrome extensions installed.'}
                  </div>
               ) : (
                  <div className="max-h-[260px] space-y-1.5 overflow-y-auto">
                     {(boot.chrome_extensions ?? []).map((ext) => (
                        <div
                           key={ext.id}
                           className="flex items-center justify-between gap-2 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-2"
                        >
                           <button
                              type="button"
                              onClick={() => {
                                 if (ext.popup_path || ext.popup)
                                    hudIpc({
                                       type: 'OPEN_CHROME_EXT_POPUP',
                                       id: ext.id,
                                    });
                                 else if (ext.options_path || ext.options_page)
                                    hudIpc({
                                       type: 'OPEN_CHROME_EXT_OPTIONS',
                                       id: ext.id,
                                    });
                                 close();
                              }}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                           >
                              {ext.icon_data_url ? (
                                 <img
                                    src={ext.icon_data_url}
                                    alt=""
                                    className="h-4 w-4 rounded-xs"
                                 />
                              ) : (
                                 <Puzzle className="h-4 w-4 text-(--fnx-accent)" />
                              )}
                              <span className="truncate text-[12px] font-medium">
                                 {ext.name}
                              </span>
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 hudIpc({ type: 'PIN_CHROME_EXT', id: ext.id })
                              }
                              className={`cursor-pointer rounded p-1 ${
                                 ext.pinned
                                    ? 'text-(--fnx-accent)'
                                    : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
                              }`}
                           >
                              <Pin className="h-3 w-3" />
                           </button>
                        </div>
                     ))}
                  </div>
               )}
            </PopoverShell>
         )}

         {/* 6. Mode Switcher Popover */}
         {activePopover === 'mode' && (
            <PopoverShell
               style={{ ...vAnchor, right: 160 }}
               className="w-[230px] p-1.5"
            >
               <MenuRow
                  icon={<Layers className="h-3.5 w-3.5" />}
                  label={zh ? '自动匹配域名' : 'Auto-detect'}
                  active={(config.active_mode || 'auto') === 'auto'}
                  onClick={() => {
                     hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: 'auto' });
                     close();
                  }}
               />
               <MenuRow
                  icon={<ShieldOff className="h-3.5 w-3.5" />}
                  label={zh ? '关闭场景覆盖' : 'Off'}
                  active={config.active_mode === 'off'}
                  onClick={() => {
                     hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: 'off' });
                     close();
                  }}
               />
               <div className="my-1 border-t border-(--fnx-border)" />
               {(config.mode_profiles ?? []).map((p) => (
                  <MenuRow
                     key={p.id}
                     icon={<Sliders className="h-3.5 w-3.5" />}
                     label={
                        zh
                           ? p.name_zh || p.name_en || p.id
                           : p.name_en || p.name_zh || p.id
                     }
                     active={config.active_mode === p.id}
                     onClick={() => {
                        hudIpc({ type: 'PATCH_HUD_PREFS', active_mode: p.id });
                        close();
                     }}
                  />
               ))}
            </PopoverShell>
         )}

         {/* 7. Task Manager Popover */}
         {activePopover === 'taskmgr' && (
            <PopoverShell
               style={{ ...vAnchor, right: 12 }}
               className="w-[280px] p-3.5 space-y-3"
            >
               <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">
                     {zh ? '内存监控' : 'Task Manager'}
                  </span>
                  <button
                     type="button"
                     onClick={close}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               </div>
               {perfStats ? (
                  <div className="space-y-1.5 font-mono text-[12px]">
                     <div className="flex justify-between">
                        <span className="text-(--fnx-secondary)">
                           {zh ? '总内存' : 'Total RAM'}
                        </span>
                        <span className="font-semibold text-(--fnx-fg)">
                           {Math.round(totalRam ?? 0)} MB
                        </span>
                     </div>
                     {hostRam != null && (
                        <div className="flex justify-between text-[11.5px] text-(--fnx-muted)">
                           <span>Host</span>
                           <span>{Math.round(hostRam)} MB</span>
                        </div>
                     )}
                     {webviewRam != null && (
                        <div className="flex justify-between text-[11.5px] text-(--fnx-muted)">
                           <span>WebView2</span>
                           <span>{Math.round(webviewRam)} MB</span>
                        </div>
                     )}
                  </div>
               ) : (
                  <div className="text-[12px] text-(--fnx-muted)">
                     {zh ? '正在采样…' : 'Sampling...'}
                  </div>
               )}
               <div className="flex gap-1.5">
                  <Button
                     size="sm"
                     onClick={() => hudIpc({ type: 'GET_RESOURCE_USAGE' })}
                  >
                     {zh ? '刷新' : 'Refresh'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => hudIpc({ type: 'FORCE_TRIM_MEMORY' })}
                  >
                     {zh ? '释放闲置内存' : 'Flush RAM'}
                  </Button>
               </div>
            </PopoverShell>
         )}

         {/* 8. Bookmark Folder Dropdown */}
         {activePopover === 'folder' && openFolderName && (
            <PopoverShell
               style={{
                  ...vAnchor,
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 250, folderAnchorX),
                  ),
               }}
               className="w-[240px] max-h-[340px] overflow-y-auto p-1.5"
            >
               {(boot.bookmarks ?? [])
                  .filter((b) => b.folder?.trim() === openFolderName)
                  .map((bm) => (
                     <MenuRow
                        key={bm.url}
                        icon={
                           <SiteEmblem
                              url={bm.url}
                              title={bm.title}
                              size="sm"
                           />
                        }
                        label={bm.title || bm.url}
                        onClick={() => {
                           hudIpc({ type: 'NAVIGATE', url: bm.url });
                           close();
                        }}
                     />
                  ))}
            </PopoverShell>
         )}

         {/* 9. Tab Context Menu */}
         {tabCtxMenu && (
            <PopoverShell
               style={{
                  top: Math.max(
                     8,
                     Math.min(window.innerHeight - 360, tabCtxMenu.y),
                  ),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 210, tabCtxMenu.x),
                  ),
               }}
               className="w-[204px] max-h-[calc(100vh-16px)] overflow-y-auto p-1.5"
            >
               <MenuRow
                  label={zh ? '刷新标签页' : 'Reload Tab'}
                  onClick={() => {
                     hudIpc({ type: 'RELOAD_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  label={zh ? '复制标签页' : 'Duplicate Tab'}
                  onClick={() => {
                     hudIpc({ type: 'DUPLICATE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={<Pin className="h-3.5 w-3.5" />}
                  label={
                     tabCtxMenu.tab.pinned
                        ? zh
                           ? '取消固定'
                           : 'Unpin Tab'
                        : zh
                          ? '固定标签页'
                          : 'Pin Tab'
                  }
                  onClick={() => {
                     hudIpc({ type: 'TOGGLE_PIN_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  icon={
                     tabCtxMenu.tab.muted ? (
                        <Volume2 className="h-3.5 w-3.5" />
                     ) : (
                        <VolumeX className="h-3.5 w-3.5" />
                     )
                  }
                  label={
                     tabCtxMenu.tab.muted
                        ? zh
                           ? '取消静音'
                           : 'Unmute Tab'
                        : zh
                          ? '静音标签页'
                          : 'Mute Tab'
                  }
                  onClick={() => {
                     hudIpc({ type: 'TOGGLE_MUTE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  label={zh ? '分离为独立窗口' : 'Detach to New Window'}
                  onClick={() => {
                     hudIpc({ type: 'DETACH_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
               <div className="my-1 border-t border-(--fnx-border)" />
               <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-(--fnx-muted) uppercase">
                  {zh ? '标签组' : 'Tab Group'}
               </div>
               {!tabCtxMenu.tab.group_id ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1">
                     {[
                        { id: 'blue', hex: '#60a5fa' },
                        { id: 'purple', hex: '#a78bfa' },
                        { id: 'emerald', hex: '#34d399' },
                        { id: 'amber', hex: '#fbbf24' },
                        { id: 'rose', hex: '#fb7185' },
                        { id: 'cyan', hex: '#22d3ee' },
                     ].map((c) => (
                        <button
                           key={c.id}
                           type="button"
                           title={
                              zh ? `新建分组 (${c.id})` : `New ${c.id} group`
                           }
                           onClick={() => {
                              hudIpc({
                                 type: 'CREATE_TAB_GROUP',
                                 tab_id: tabCtxMenu.tab.id,
                                 title: zh ? '分组' : 'Group',
                                 color: c.id,
                              });
                              setTabCtxMenu(null);
                           }}
                           className="h-4 w-4 cursor-pointer rounded-full border border-white/20 transition-transform hover:scale-115"
                           style={{ background: c.hex }}
                        />
                     ))}
                  </div>
               ) : (
                  <>
                     <MenuRow
                        label={zh ? '移出当前分组' : 'Remove from Group'}
                        onClick={() => {
                           hudIpc({
                              type: 'SET_TAB_GROUP',
                              tab_id: tabCtxMenu.tab.id,
                              group_id: '',
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                     <MenuRow
                        danger
                        label={zh ? '关闭整组标签' : 'Close Tab Group'}
                        onClick={() => {
                           hudIpc({
                              type: 'CLOSE_TAB_GROUP',
                              group_id: tabCtxMenu.tab.group_id,
                           });
                           setTabCtxMenu(null);
                        }}
                     />
                  </>
               )}
               <div className="my-1 border-t border-(--fnx-border)" />
               <MenuRow
                  label={zh ? '关闭其他标签页' : 'Close Other Tabs'}
                  onClick={() => {
                     hudIpc({
                        type: 'CLOSE_OTHER_TABS',
                        id: tabCtxMenu.tab.id,
                     });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  label={zh ? '关闭右侧标签页' : 'Close Tabs to Right'}
                  onClick={() => {
                     hudIpc({
                        type: 'CLOSE_TABS_TO_RIGHT',
                        id: tabCtxMenu.tab.id,
                     });
                     setTabCtxMenu(null);
                  }}
               />
               <MenuRow
                  danger
                  label={zh ? '关闭此标签页' : 'Close Tab'}
                  onClick={() => {
                     hudIpc({ type: 'CLOSE_TAB', id: tabCtxMenu.tab.id });
                     setTabCtxMenu(null);
                  }}
               />
            </PopoverShell>
         )}

         {/* 10. Hover Tab Preview Card (Passive) */}
         {hoverCard && !tabCtxMenu && !activePopover && (
            <div
               data-hud-region="passive"
               data-hud-radius="10"
               style={{
                  top: Math.min(window.innerHeight - 90, hoverCard.y),
                  left: Math.max(
                     8,
                     Math.min(window.innerWidth - 268, hoverCard.x),
                  ),
               }}
               className="pointer-events-none fixed z-40 w-[256px] rounded-(--r-md) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-2.5 shadow-xl"
            >
               <div className="truncate text-[12px] font-medium text-(--fnx-fg)">
                  {hoverCard.tab.title || formatHost(hoverCard.tab.url)}
               </div>
               <div className="mt-0.5 truncate font-mono text-[10.5px] text-(--fnx-muted)">
                  {hoverCard.tab.url}
               </div>
            </div>
         )}

         {/* 11. Floating Vault Autofill Matches Card */}
         {vaultMatches && vaultList.length > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="12"
               style={{
                  ...(dockBottom
                     ? { bottom: edgePx + 8 }
                     : { top: edgePx + 8 }),
                  right: 16,
               }}
               className="fixed z-50 w-[280px] rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-3 shadow-2xl"
            >
               <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
                     <KeyRound className="h-3.5 w-3.5 text-(--fnx-accent)" />
                     {zh ? '自动填充已保存密码' : 'Autofill Saved Login'}
                  </span>
                  <button
                     type="button"
                     onClick={clearVaultMatches}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               </div>
               <div className="space-y-1">
                  {vaultList.map((entry) => (
                     <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                           hudIpc({ type: 'VAULT_FILL_ENTRY', id: entry.id });
                           clearVaultMatches();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-(--r-md) bg-(--fnx-surface) px-2.5 py-1.5 text-left hover:bg-[var(--fnx-hover)]"
                     >
                        <User className="h-3.5 w-3.5 text-(--fnx-muted)" />
                        <div className="min-w-0 flex-1">
                           <div className="truncate text-[12px] font-medium">
                              {entry.username ||
                                 entry.title ||
                                 entry.host ||
                                 entry.origin}
                           </div>
                        </div>
                     </button>
                  ))}
               </div>
            </div>
         )}

         {/* 12. Floating Vault Save Prompt Card */}
         {vaultSavePrompt && (
            <div
               data-hud-region="passive"
               data-hud-radius="12"
               style={{
                  ...(dockBottom
                     ? { bottom: edgePx + 8 }
                     : { top: edgePx + 8 }),
                  right: 16,
               }}
               className="fixed z-50 w-[300px] rounded-(--r-lg) border border-(--fnx-accent)/50 bg-(--fnx-panel) p-3.5 shadow-2xl"
            >
               <div className="mb-1 text-[13px] font-semibold">
                  {vaultSavePrompt.is_update
                     ? zh
                        ? '更新已保存的密码？'
                        : 'Update saved password?'
                     : zh
                       ? '保存此网站登录凭据？'
                       : 'Save login to Vault?'}
               </div>
               <div className="mb-3 truncate font-mono text-[11.5px] text-(--fnx-muted)">
                  {vaultSavePrompt.username} · {vaultSavePrompt.origin}
               </div>
               <div className="flex justify-end gap-1.5">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => {
                        hudIpc({
                           type: 'VAULT_SAVE_DECISION',
                           decision: 'never',
                           origin: vaultSavePrompt.origin,
                        });
                        clearVaultSavePrompt();
                     }}
                  >
                     {zh ? '永不' : 'Never'}
                  </Button>
                  <Button size="sm" onClick={clearVaultSavePrompt}>
                     {zh ? '暂不' : 'Not now'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => {
                        hudIpc({
                           type: 'VAULT_SAVE_DECISION',
                           decision: 'save',
                           origin: vaultSavePrompt.origin,
                           username: vaultSavePrompt.username,
                           password: vaultSavePrompt.password,
                           title: vaultSavePrompt.title,
                        });
                        clearVaultSavePrompt();
                     }}
                  >
                     {zh ? '保存' : 'Save'}
                  </Button>
               </div>
            </div>
         )}

         {/* 13. Popup Blocked Floating Pill */}
         {popupBlocked && (
            <div
               data-hud-region="passive"
               data-hud-radius="12"
               style={{
                  ...(dockBottom
                     ? { bottom: edgePx + 8 }
                     : { top: edgePx + 8 }),
                  right: 16,
               }}
               className="fixed z-50 w-[310px] rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-(--fnx-panel) p-3 shadow-2xl"
            >
               <div className="mb-1 flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold">
                     {zh ? '已拦截弹窗' : 'Popup Blocked'}
                  </span>
                  <button
                     type="button"
                     onClick={clearPopupBlocked}
                     className="cursor-pointer text-(--fnx-muted) hover:text-(--fnx-fg)"
                  >
                     <X className="h-3.5 w-3.5" />
                  </button>
               </div>
               <div className="mb-2.5 truncate font-mono text-[11px] text-(--fnx-muted)">
                  {popupBlocked.target_url || popupBlocked.source_host}
               </div>
               <div className="flex justify-end gap-1.5">
                  {popupBlocked.target_url && (
                     <Button
                        size="sm"
                        onClick={() => {
                           hudIpc({
                              type: 'SHIELD_ALLOW_POPUP_ONCE',
                              url: popupBlocked.target_url,
                           });
                           clearPopupBlocked();
                        }}
                     >
                        {zh ? '本次打开' : 'Open Once'}
                     </Button>
                  )}
                  {popupBlocked.source_host && (
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                           hudIpc({
                              type: 'SHIELD_TRUST_POPUP_SITE',
                              host: popupBlocked.source_host,
                           });
                           clearPopupBlocked();
                        }}
                     >
                        {zh ? '信任此站' : 'Always Allow'}
                     </Button>
                  )}
               </div>
            </div>
         )}
      </>
   );
};
