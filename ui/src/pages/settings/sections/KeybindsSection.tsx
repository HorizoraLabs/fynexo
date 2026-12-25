import React, { useEffect, useState } from 'react';
import { Download, Keyboard, RotateCcw, Upload } from 'lucide-react';
import { Button, Select } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionFooterActions,
   SectionHeader,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

const DEFAULT_KEYBINDS: Record<string, string> = {
   omnibox: 'Ctrl+L',
   new_tab: 'Ctrl+T',
   close_tab: 'Ctrl+W',
   reopen_closed_tab: 'Ctrl+Shift+T',
   next_tab: 'Ctrl+Tab',
   prev_tab: 'Ctrl+Shift+Tab',
   reload: 'Ctrl+R',
   go_back: 'Alt+ArrowLeft',
   go_forward: 'Alt+ArrowRight',
   toggle_side_panel: 'Alt+S',
   pin_tab: 'Alt+P',
   mute_tab: 'Alt+M',
   devtools: 'F12',
   dev_drawer: 'Ctrl+Shift+J',
   new_window: 'Ctrl+N',
   new_incognito_window: 'Ctrl+Shift+N',
   boss_key: 'Alt+Shift+H',
   bookmark_page: 'Ctrl+D',
   find_in_page: 'Ctrl+F',
   reader_mode: 'Alt+R',
   force_dark: 'Alt+Shift+D',
   fullscreen: 'F11',
   preferences: 'Ctrl+,',
   zoom_in: 'Ctrl+=',
   zoom_out: 'Ctrl+-',
   zoom_reset: 'Ctrl+0',
};

const KEYBIND_LABELS: Array<{
   key: string;
   zh: string;
   en: string;
   scopeZh: string;
   scopeEn: string;
}> = [
   {
      key: 'omnibox',
      zh: '聚焦地址栏 / 搜索',
      en: 'Focus Address Bar',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'new_tab',
      zh: '新建标签页',
      en: 'New Tab',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'close_tab',
      zh: '关闭当前标签页',
      en: 'Close Active Tab',
      scopeZh: '当前标签',
      scopeEn: 'Active Tab',
   },
   {
      key: 'reopen_closed_tab',
      zh: '恢复最近关闭的标签页',
      en: 'Reopen Closed Tab',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'next_tab',
      zh: '切换到下一个标签页',
      en: 'Next Tab',
      scopeZh: '标签栏',
      scopeEn: 'Tab Strip',
   },
   {
      key: 'prev_tab',
      zh: '切换到上一个标签页',
      en: 'Previous Tab',
      scopeZh: '标签栏',
      scopeEn: 'Tab Strip',
   },
   {
      key: 'reload',
      zh: '刷新当前页面',
      en: 'Reload Page',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'go_back',
      zh: '后退',
      en: 'Go Back',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'go_forward',
      zh: '前进',
      en: 'Go Forward',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'toggle_side_panel',
      zh: '切换侧边栏',
      en: 'Toggle Side Panel',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'pin_tab',
      zh: '固定 / 取消固定标签',
      en: 'Pin / Unpin Tab',
      scopeZh: '当前标签',
      scopeEn: 'Active Tab',
   },
   {
      key: 'mute_tab',
      zh: '静音 / 取消静音标签',
      en: 'Mute / Unmute Tab',
      scopeZh: '当前标签',
      scopeEn: 'Active Tab',
   },
   {
      key: 'bookmark_page',
      zh: '收藏当前页面',
      en: 'Bookmark Page',
      scopeZh: '当前标签',
      scopeEn: 'Active Tab',
   },
   {
      key: 'find_in_page',
      zh: '页内查找',
      en: 'Find in Page',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'reader_mode',
      zh: '切换阅读模式',
      en: 'Toggle Reader Mode',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'force_dark',
      zh: '强制网页深色',
      en: 'Toggle Force Dark',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'devtools',
      zh: '开发者工具',
      en: 'Developer Tools',
      scopeZh: 'WebView2',
      scopeEn: 'WebView2',
   },
   {
      key: 'dev_drawer',
      zh: '开发者抽屉',
      en: 'Developer Drawer',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'new_window',
      zh: '新建窗口',
      en: 'New Window',
      scopeZh: '窗口',
      scopeEn: 'Window',
   },
   {
      key: 'new_incognito_window',
      zh: '新建无痕窗口',
      en: 'New InPrivate Window',
      scopeZh: '窗口',
      scopeEn: 'Window',
   },
   {
      key: 'boss_key',
      zh: '老板键（一键隐藏）',
      en: 'Boss Key (Quick Hide)',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'fullscreen',
      zh: '切换全屏',
      en: 'Toggle Fullscreen',
      scopeZh: '窗口',
      scopeEn: 'Window',
   },
   {
      key: 'preferences',
      zh: '打开偏好设置',
      en: 'Open Preferences',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      key: 'zoom_in',
      zh: '放大页面',
      en: 'Zoom In',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'zoom_out',
      zh: '缩小页面',
      en: 'Zoom Out',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
   {
      key: 'zoom_reset',
      zh: '重置页面缩放',
      en: 'Reset Zoom',
      scopeZh: '当前视口',
      scopeEn: 'Viewport',
   },
];

const BUILTIN_SHORTCUTS: Array<{
   keys: string;
   zh: string;
   en: string;
   scopeZh: string;
   scopeEn: string;
}> = [
   {
      keys: 'Ctrl+K',
      zh: '打开命令面板（快速跳转与宏命令）',
      en: 'Open Command Palette',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      keys: 'Ctrl+\\',
      zh: '切换分屏视图',
      en: 'Toggle Split View',
      scopeZh: '当前标签',
      scopeEn: 'Active Tab',
   },
   {
      keys: 'Ctrl+Shift+R',
      zh: '硬刷新并忽略缓存',
      en: 'Hard Reload & Bypass Cache',
      scopeZh: 'WebView2',
      scopeEn: 'WebView2',
   },
   {
      keys: 'Ctrl+H',
      zh: '打开历史记录',
      en: 'Open History',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      keys: 'Ctrl+J',
      zh: '打开下载管理',
      en: 'Open Downloads',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      keys: 'Ctrl+Shift+B',
      zh: '显示 / 隐藏书签栏',
      en: 'Toggle Bookmarks Bar',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      keys: 'Ctrl+Shift+O',
      zh: '打开书签管理器',
      en: 'Open Bookmarks',
      scopeZh: '全局顶栏',
      scopeEn: 'Global Shell',
   },
   {
      keys: 'Ctrl+1..8',
      zh: '快速跳转第 1–8 个标签页',
      en: 'Jump to Tab 1–8',
      scopeZh: '标签栏',
      scopeEn: 'Tab Strip',
   },
   {
      keys: 'Ctrl+9',
      zh: '跳转至最后一个标签页',
      en: 'Jump to Last Tab',
      scopeZh: '标签栏',
      scopeEn: 'Tab Strip',
   },
];

const DEFAULT_GESTURES: Record<string, string> = {
   L: 'go_back',
   R: 'go_forward',
   U: 'scroll_top',
   D: 'scroll_bottom',
   DR: 'close_tab',
   DL: 'reopen_closed_tab',
   UD: 'reload',
   UR: 'next_tab',
   UL: 'prev_tab',
};

const GESTURE_ACTIONS = [
   { v: 'go_back', zh: '后退', en: 'Go Back' },
   { v: 'go_forward', zh: '前进', en: 'Go Forward' },
   { v: 'reload', zh: '刷新页面', en: 'Reload' },
   { v: 'new_tab', zh: '新建标签页', en: 'New Tab' },
   { v: 'close_tab', zh: '关闭当前标签', en: 'Close Tab' },
   { v: 'reopen_closed_tab', zh: '恢复关闭的标签', en: 'Reopen Closed Tab' },
   { v: 'scroll_top', zh: '回到顶部', en: 'Scroll to Top' },
   { v: 'scroll_bottom', zh: '滚到底部', en: 'Scroll to Bottom' },
   { v: 'next_tab', zh: '下一标签', en: 'Next Tab' },
   { v: 'prev_tab', zh: '上一标签', en: 'Prev Tab' },
   { v: 'none', zh: '禁用', en: 'Disabled' },
];

export const KeybindsSection: React.FC = () => {
   const { config, keybinds, zh, saveKeybinds, updateConfig, showToast } =
      useSettings();
   const [recordingKey, setRecordingKey] = useState<string | null>(null);
   const gestures = { ...DEFAULT_GESTURES, ...(config.gesture_bindings ?? {}) };

   useEffect(() => {
      window.__fynexo_recording_keybind__ = Boolean(recordingKey);
      if (!recordingKey) return;

      const onKeyDown = (e: KeyboardEvent) => {
         e.preventDefault();
         e.stopPropagation();
         if (e.key === 'Escape') {
            setRecordingKey(null);
            return;
         }
         if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

         const parts: string[] = [];
         if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
         if (e.altKey) parts.push('Alt');
         if (e.shiftKey && e.key !== '+' && e.key !== '=') parts.push('Shift');

         let k = e.key;
         if (k === ' ') k = 'Space';
         else if (k.length === 1) k = k.toUpperCase();
         parts.push(k);

         const combo = parts.join('+');
         const next = {
            ...DEFAULT_KEYBINDS,
            ...keybinds,
            [recordingKey]: combo,
         };
         const conflictKey = Object.keys(next).find(
            (other) =>
               other !== recordingKey &&
               next[other].toLowerCase() === combo.toLowerCase(),
         );
         const conflictMeta = conflictKey
            ? KEYBIND_LABELS.find((item) => item.key === conflictKey)
            : undefined;
         const conflictName = conflictMeta
            ? zh
               ? conflictMeta.zh
               : conflictMeta.en
            : conflictKey;
         setRecordingKey(null);
         saveKeybinds(
            next,
            conflictKey
               ? translate(
                    zh,
                    'settings.keybinds.bound_warning_conflicts_with',
                    {
                       v0: combo,
                       v1: conflictName,
                    },
                 )
               : translate(zh, 'settings.keybinds.bound_shortcut', {
                    v0: combo,
                 }),
         );
      };

      window.addEventListener('keydown', onKeyDown, true);
      return () => {
         window.__fynexo_recording_keybind__ = false;
         window.removeEventListener('keydown', onKeyDown, true);
      };
   }, [recordingKey, keybinds, saveKeybinds, zh]);

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.keybinds.keybinds')}
            subtitle={translate(zh, 'settings.keybinds.subtitle')}
         />

         {/* Core Keybindings — Obsidian Table Card */}
         <GroupLabel right={translate(zh, 'settings.keybinds.click_to_rebind')}>
            {translate(zh, 'settings.keybinds.core_keybindings')}
         </GroupLabel>
         <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-(--fnx-hairline) bg-(--fnx-surface)/50 px-4 py-2 text-[11.5px] font-medium text-(--fnx-muted) sm:grid-cols-[minmax(0,1fr)_136px_172px]">
               <span>{translate(zh, 'settings.keybinds.col_command')}</span>
               <span className="hidden sm:inline">
                  {translate(zh, 'settings.keybinds.col_scope')}
               </span>
               <span className="text-right">
                  {translate(zh, 'settings.keybinds.col_shortcut')}
               </span>
            </div>
            <div className="divide-y divide-(--fnx-hairline)">
               {KEYBIND_LABELS.map((item) => {
                  const curVal =
                     keybinds[item.key] || DEFAULT_KEYBINDS[item.key] || '';
                  const defVal = DEFAULT_KEYBINDS[item.key] || '';
                  const isRec = recordingKey === item.key;
                  const isCustom = Boolean(
                     defVal && curVal && curVal !== defVal,
                  );
                  return (
                     <div
                        key={item.key}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-(--fnx-elevated)/40 sm:grid-cols-[minmax(0,1fr)_136px_172px]"
                     >
                        <span className="min-w-0 truncate text-[13px] font-medium text-(--fnx-fg)">
                           {zh ? item.zh : item.en}
                        </span>
                        <span className="hidden truncate text-[12px] text-(--fnx-muted) sm:inline">
                           {zh ? item.scopeZh : item.scopeEn}
                        </span>
                        <div className="flex shrink-0 items-center justify-end gap-1.5">
                           {isCustom && !isRec && (
                              <button
                                 type="button"
                                 onClick={() => {
                                    const next = {
                                       ...DEFAULT_KEYBINDS,
                                       ...keybinds,
                                       [item.key]: defVal,
                                    };
                                    saveKeybinds(
                                       next,
                                       translate(
                                          zh,
                                          'settings.keybinds.reset_to_default',
                                          { v0: defVal },
                                       ),
                                    );
                                 }}
                                 className="cursor-pointer rounded p-1 text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
                                 title={translate(
                                    zh,
                                    'settings.keybinds.reset_to',
                                    { v0: defVal },
                                 )}
                              >
                                 <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                           )}
                           <button
                              type="button"
                              onClick={() =>
                                 setRecordingKey(isRec ? null : item.key)
                              }
                              className={`inline-flex h-7 min-w-[78px] cursor-pointer items-center justify-center whitespace-nowrap rounded-md border px-2.5 font-mono text-[11.5px] font-medium transition-colors ${
                                 isRec
                                    ? 'border-(--fnx-accent) bg-(--fnx-accent-bg) text-(--fnx-accent-text)'
                                    : 'border-(--fnx-hairline-hover) bg-(--fnx-surface) text-(--fnx-fg) hover:border-(--fnx-accent)/60 hover:bg-(--fnx-elevated)'
                              }`}
                           >
                              {isRec
                                 ? translate(zh, 'settings.keybinds.press_keys')
                                 : curVal || '—'}
                           </button>
                        </div>
                     </div>
                  );
               })}
            </div>
         </div>

         {/* Built-in Browser Shortcuts */}
         <GroupLabel>
            {translate(
               zh,
               'settings.keybinds.built_in_standard_browser_shortcuts',
            )}
         </GroupLabel>
         <div className="overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88">
            <div className="divide-y divide-(--fnx-hairline)">
               {BUILTIN_SHORTCUTS.map((s) => (
                  <div
                     key={s.keys}
                     className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-(--fnx-elevated)/40 sm:grid-cols-[minmax(0,1fr)_136px_172px]"
                  >
                     <span className="inline-flex min-w-0 items-center gap-2 text-[12.5px] font-medium text-(--fnx-fg)">
                        <Keyboard className="size-3.5 shrink-0 text-(--fnx-muted)" />
                        <span className="truncate">{zh ? s.zh : s.en}</span>
                     </span>
                     <span className="hidden truncate text-[12px] text-(--fnx-muted) sm:inline">
                        {zh ? s.scopeZh : s.scopeEn}
                     </span>
                     <div className="flex justify-end">
                        <kbd className="inline-flex h-7 min-w-[78px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 font-mono text-[11.5px] text-(--fnx-secondary)">
                           {s.keys}
                        </kbd>
                     </div>
                  </div>
               ))}
            </div>
         </div>

         {/* Right-click Mouse Gestures */}
         <GroupLabel
            right={
               <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                     updateConfig(
                        { gesture_bindings: {} },
                        translate(zh, 'settings.general.reset_gestures'),
                     )
                  }
               >
                  {translate(zh, 'settings.general.reset')}
               </Button>
            }
         >
            {translate(zh, 'settings.general.right_click_mouse_gestures')}
         </GroupLabel>
         <div className="grid grid-cols-1 gap-2 rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-3 sm:grid-cols-2">
            {Object.keys(DEFAULT_GESTURES).map((seq) => (
               <div
                  key={seq}
                  className="flex items-center justify-between gap-2 rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface)/85 px-2.5 py-1.5"
               >
                  <kbd className="min-w-7 shrink-0 font-mono text-[12px] font-semibold text-(--fnx-accent)">
                     {seq}
                  </kbd>
                  <Select
                     value={gestures[seq] || 'none'}
                     onChange={(e) =>
                        updateConfig({
                           gesture_bindings: {
                              ...gestures,
                              [seq]: e.target.value,
                           },
                        })
                     }
                     className="h-7 min-w-0 flex-1 text-[12px]"
                  >
                     {GESTURE_ACTIONS.map((a) => (
                        <option key={a.v} value={a.v}>
                           {zh ? a.zh : a.en}
                        </option>
                     ))}
                  </Select>
               </div>
            ))}
         </div>

         <SectionFooterActions
            rows={[
               {
                  id: 'import_export',
                  label: translate(zh, 'settings.footer.import_export_data'),
                  hint: translate(zh, 'settings.footer.keybinds_io_hint'),
                  actions: (
                     <>
                        <Button
                           size="sm"
                           onClick={() =>
                              pickJsonFile((json, filename) => {
                                 sendIpc({
                                    type: 'IMPORT_KEYBINDS_JSON',
                                    json,
                                    filename,
                                 });
                                 showToast(
                                    translate(
                                       zh,
                                       'settings.keybinds.imported_keybinds',
                                    ),
                                 );
                              })
                           }
                        >
                           <Upload className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.keybinds.import')}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() => sendIpc({ type: 'EXPORT_KEYBINDS' })}
                        >
                           <Download className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.keybinds.export')}
                        </Button>
                     </>
                  ),
               },
               {
                  id: 'reset',
                  label: translate(zh, 'settings.footer.reset_to_defaults'),
                  hint: translate(zh, 'settings.footer.keybinds_reset_hint'),
                  danger: true,
                  actions: (
                     <ConfirmButton
                        label={translate(
                           zh,
                           'settings.keybinds.reset_defaults',
                        )}
                        onConfirm={() => {
                           sendIpc({ type: 'RESET_KEYBINDS' });
                           showToast(
                              translate(
                                 zh,
                                 'settings.keybinds.reset_all_keybinds_to_defaults',
                              ),
                           );
                        }}
                     />
                  ),
               },
            ]}
         />
      </div>
   );
};
